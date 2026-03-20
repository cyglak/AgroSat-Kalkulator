import os
from datetime import datetime, timedelta
from fastapi import FastAPI, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
import ee

app = FastAPI(title="AgroSat GEE API")

# Konfiguracja CORS pod kątem ruchu z front-endu
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1.1 Konfiguracja FastAPI, CORS i inicjalizacja interfejsu z GEE
@app.on_event("startup")
async def startup_event():
    try:
        ee.Initialize(project='adroit-arcana-468110-t1')
        print("Pomyślnie zainicjalizowano Google Earth Engine.")
    except Exception as e:
        print(f"Błąd inicjalizacji z projektem: {e}")
        try:
            ee.Initialize()
            print("Pomyślnie zainicjalizowano GEE (fallback).")
        except Exception as e2:
            print(f"Nie udało się zainicjalizować GEE: {e2}")

def mask_s2_clouds(image):
    qa = image.select('QA60')
    cloud_bit_mask = 1 << 10
    cirrus_bit_mask = 1 << 11
    mask = qa.bitwiseAnd(cloud_bit_mask).eq(0).And(qa.bitwiseAnd(cirrus_bit_mask).eq(0))
    return image.updateMask(mask).divide(10000).copyProperties(image, ["system:time_start"])

def add_indices(image):
    ndvi = image.normalizedDifference(['B8', 'B4']).rename('NDVI')
    ndmi = image.normalizedDifference(['B8', 'B11']).rename('NDMI')
    ndre = image.normalizedDifference(['B8', 'B5']).rename('NDRE')
    evi = image.expression(
        '2.5 * ((NIR - RED) / (NIR + 6 * RED - 7.5 * BLUE + 1))', {
            'NIR': image.select('B8'),
            'RED': image.select('B4'),
            'BLUE': image.select('B2')
        }).rename('EVI')
    msavi = image.expression(
        '(2 * NIR + 1 - sqrt(pow(2 * NIR + 1, 2) - 8 * (NIR - RED))) / 2.0', {
            'NIR': image.select('B8'),
            'RED': image.select('B4')
        }).rename('MSAVI')
    return image.addBands([ndvi, ndmi, evi, ndre, msavi])


def get_latest_s2_image(aoi: ee.Geometry):
    now = ee.Date(datetime.now().strftime("%Y-%m-%d"))
    # Szukamy zdjęć do 14 dni wstecz dla większej precyzji rolniczej
    start_date = now.advance(-14, 'day')
    
    collection = (ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
                  .filterBounds(aoi)
                  .filterDate(start_date, now)
                  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
                  .map(mask_s2_clouds))
    
    # Używamy mediany zamiast pojedynczej ucętej klatki
    return collection.median()

wis_params = {
  'NDVI':   {'min': 0.1, 'max': 0.85, 'palette': ['CE7E45', 'DF923D', 'F1B555', 'FCD163', '99B718', '74A901', '66A000', '529400', '3E8601', '207401']},
  'NDMI':   {'min': -0.2, 'max': 0.5, 'palette': ['d73027', 'fc8d59', 'fee090', 'e0f3f8', '91bfdb', '4575b4']}, 
  'EVI':    {'min': 0.0, 'max': 0.8,  'palette': ['FFFFFF', 'CE7E45', 'DF923D', 'F1B555', 'FCD163', '99B718', '74A901', '66A000', '529400']},
  'NDRE':   {'min': 0.0, 'max': 0.6,  'palette': ['b71c1c', 'e65100', 'f9a825', '388e3c', '1b5e20']},
  'MSAVI':  {'min': 0.0, 'max': 0.8,  'palette': ['FFFFFF', 'CE7E45', 'DF923D', 'F1B555', 'FCD163', '99B718', '74A901', '66A000', '529400']}
}

# 1.2 Implementacja zapytania GET /api/layers
@app.get("/api/layers")
async def get_layers(lat: float = 52.228, lng: float = 17.279):
    try:
        point = ee.Geometry.Point([lng, lat])
        aoi = point.buffer(10000).bounds()
        
        image = get_latest_s2_image(aoi)
        
        info = image.getInfo()
        if not info:
            raise HTTPException(status_code=404, detail="Brak bezchmurnego zdjęcia S2 dla wybranego obszaru z ostatnich 30 dni.")
            
        img_with_indices = add_indices(image).clip(aoi)
        
        response_layers = {}
        for index_name in ['NDVI', 'NDMI', 'EVI', 'NDRE', 'MSAVI']:
            band_img = img_with_indices.select(index_name)
            map_id_dict = ee.Image(band_img).getMapId(wis_params[index_name])
            response_layers[index_name] = map_id_dict['tile_fetcher'].url_format
            
        return {
            "status": "success",
            "center": {"lat": lat, "lng": lng},
            "layers": response_layers
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
        
# 1.3 Implementacja zapytania POST /api/stats
@app.post("/api/stats")
async def get_stats(geojson: dict = Body(...), lat: float = 52.228, lng: float = 17.279):
    try:
        # Obsługa GeoJSON z leaflet (zazwyczaj leci jako object z propercją geometry, ew. Feature, ew. Polygon)
        geom_dict = geojson.get('geometry', geojson)
        if geojson.get('type') == 'Feature':
            geom_dict = geojson.get('geometry')
        elif geojson.get('type') == 'FeatureCollection':
            geom_dict = geojson.get('features', [{}])[0].get('geometry', {})
            
        polygon = ee.Geometry(geom_dict)
        
        # Generujemy AOI i bierzemy to samo zdjęcie by liczby się zgadzały z mapą
        point = ee.Geometry.Point([lng, lat])
        aoi = point.buffer(10000).bounds()
        image = get_latest_s2_image(aoi)
        img_with_indices = add_indices(image)
        
        stats = img_with_indices.select(['NDVI', 'NDRE', 'MSAVI']).reduceRegion(
            reducer=ee.Reducer.mean(),
            geometry=polygon,
            scale=10,
            maxPixels=1e9
        ).getInfo()
        
        # Generowanie warstwy Stref VRA dla AOI
        ndvi_band = img_with_indices.select('NDVI')
        percentiles = ndvi_band.reduceRegion(
            reducer=ee.Reducer.percentile([33, 67]),
            geometry=polygon,
            scale=10,
            maxPixels=1e9
        ).getInfo()
        
        p33 = percentiles.get('NDVI_p33')
        p67 = percentiles.get('NDVI_p67')
        
        vra_url = None
        if p33 is not None and p67 is not None:
            zone_img = ee.Image(0).where(ndvi_band.lte(p33), 1)\
                                  .where(ndvi_band.gt(p33).And(ndvi_band.lte(p67)), 2)\
                                  .where(ndvi_band.gt(p67), 3)\
                                  .updateMask(ndvi_band.mask())\
                                  .clip(polygon)
                                  
            vra_params = {'min': 1, 'max': 3, 'palette': ['c62828', 'f9a825', '1b5e20']}
            map_id_dict = zone_img.getMapId(vra_params)
            vra_url = map_id_dict['tile_fetcher'].url_format
        
        return {
            "status": "success",
            "stats": {
                "NDVI": stats.get('NDVI'),
                "NDRE": stats.get('NDRE'),
                "MSAVI": stats.get('MSAVI')
            },
            "vra_layer": vra_url,
            "vra_percentiles": {"p33": p33, "p67": p67}
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# 1.4 Eksport Shapefile VRA połączony z danymi nawozowymi
@app.post("/api/export_shapefile")
async def export_shapefile(data: dict = Body(...), lat: float = 52.228, lng: float = 17.279):
    try:
        geojson = data.get('geojson')
        if not geojson:
            raise HTTPException(status_code=400, detail="Brak obrysu (geojson)")
            
        p33 = float(data.get('p33'))
        p67 = float(data.get('p67'))
        rates = data.get('rates') 
        if p33 is None or p67 is None or not rates:
            raise HTTPException(status_code=400, detail="Brak zdefiniowanych stref lub percentyli.")
            
        # Odbudowa geometrii jak przy statystykach
        geom_dict = geojson.get('geometry', geojson)
        if geojson.get('type') == 'Feature':
            geom_dict = geojson.get('geometry')
        elif geojson.get('type') == 'FeatureCollection':
            geom_dict = geojson.get('features', [{}])[0].get('geometry', {})
            
        polygon = ee.Geometry(geom_dict)
        point = ee.Geometry.Point([lng, lat])
        aoi = point.buffer(10000).bounds()
        
        image = get_latest_s2_image(aoi)
        img_with_indices = add_indices(image)
        ndvi_band = img_with_indices.select('NDVI')
        
        zone_img = ee.Image(0).where(ndvi_band.lte(p33), 1)\
                              .where(ndvi_band.gt(p33).And(ndvi_band.lte(p67)), 2)\
                              .where(ndvi_band.gt(p67), 3)\
                              .updateMask(ndvi_band.mask())\
                              .clip(polygon).rename('zone')
                              
        vectors = zone_img.reduceToVectors(
            geometry=polygon,
            scale=10, 
            geometryType='polygon',
            eightConnected=False,
            labelProperty='zone'
        )
        
        # Metadane JSON z dawkowania (N,P,K z frontend) do Słowników GEE
        ee_dict_n = ee.Dictionary({ '1': rates['1']['N'], '2': rates['2']['N'], '3': rates['3']['N'] })
        ee_dict_p = ee.Dictionary({ '1': rates['1']['P'], '2': rates['2']['P'], '3': rates['3']['P'] })
        ee_dict_k = ee.Dictionary({ '1': rates['1']['K'], '2': rates['2']['K'], '3': rates['3']['K'] })
        ee_dict_name = ee.Dictionary({ '1': rates['1']['name'], '2': rates['2']['name'], '3': rates['3']['name'] })
        
        def add_properties(feature):
            zone_val = ee.Number(feature.get('zone')).format('%d')
            return feature.set({
                'Z_NAME': ee_dict_name.get(zone_val),
                'N_RATE': ee.Number(ee_dict_n.get(zone_val)),
                'P_RATE': ee.Number(ee_dict_p.get(zone_val)),
                'K_RATE': ee.Number(ee_dict_k.get(zone_val))
            })
            
        vectors_with_props = vectors.map(add_properties)
        
        # Generowanie linku do pobrania pobranego obiektu przez Earth Engine
        url = vectors_with_props.getDownloadURL(
            filetype='SHP',
            selectors=['Z_NAME', 'N_RATE', 'P_RATE', 'K_RATE', 'zone'],
            filename='AgroSat_VRA_Zones'
        )
        
        return {
            "status": "success",
            "download_url": url
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
