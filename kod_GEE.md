// =============================================================================
// 1. DEFINICJA OBSZARU (AOI) - Środa Wielkopolska (10km)
// =============================================================================
var srodaCenter = ee.Geometry.Point([17.279, 52.228]);
var aoi = srodaCenter.buffer(10000).bounds();

Map.centerObject(aoi, 11);
Map.style().set('cursor', 'crosshair');

var empty = ee.Image().byte();
var aoiOutline = empty.paint({featureCollection: ee.FeatureCollection(aoi), color: 1, width: 2});
Map.layers().set(0, ui.Map.Layer(aoiOutline, {palette: 'gray'}, 'AOI - Granica 10km', true));

// =============================================================================
// 2. WŁASNY PLIK SHAPEFILE (Z Atrybutami)
// =============================================================================
var uprawyWlkp = ee.FeatureCollection('projects/adroit-arcana-468110-t1/assets/2025_uprawy_woj_30_akt_public');
var polaAOI = uprawyWlkp.filterBounds(aoi);

// Warstwa 1: Tylko żółte granice wizualne (żeby nie zasłaniały mapy)
Map.layers().set(1, ui.Map.Layer(polaAOI.style({color: 'yellow', fillColor: '00000000', width: 2}), {}, 'Granice pól (Wizualne)', true));

// Warstwa ukryta: Pełne wektory z danymi (dla natywnej zakładki Inspector w GEE)
Map.layers().set(6, ui.Map.Layer(polaAOI, {color: 'yellow'}, 'Dane Wektorowe (Native Inspector)', false));

// Zamieniamy na maskę
var croplandMask = ee.Image.constant(1).clipToCollection(polaAOI).mask();

// =============================================================================
// 3. FUNKCJE PRZETWARZAJĄCE WSKAŹNIKI (OPTYKA S2)
// =============================================================================
function maskS2clouds(image) {
  var qa = image.select('QA60');
  var cloudBitMask = 1 << 10;
  var cirrusBitMask = 1 << 11;
  var mask = qa.bitwiseAnd(cloudBitMask).eq(0).and(qa.bitwiseAnd(cirrusBitMask).eq(0));
  return image.updateMask(mask).divide(10000).copyProperties(image, ["system:time_start"]);
}

function addIndices(image) {
  var ndvi = image.normalizedDifference(['B8', 'B4']).rename('NDVI');
  var ndmi = image.normalizedDifference(['B8', 'B11']).rename('NDMI'); 
  var evi = image.expression('2.5 * ((NIR - RED) / (NIR + 6 * RED - 7.5 * BLUE + 1))', 
      {'NIR': image.select('B8'), 'RED': image.select('B4'), 'BLUE': image.select('B2')}).rename('EVI');
  var msavi2 = image.expression('(2 * NIR + 1 - sqrt(pow((2 * NIR + 1), 2) - 8 * (NIR - RED))) / 2', 
      {'NIR': image.select('B8'), 'RED': image.select('B4')}).rename('MSAVI2');
  
  return image.addBands([ndvi, ndmi, evi, msavi2]);
}

// =============================================================================
// 4. BAZA DANYCH S2 I S1 (RADAR)
// =============================================================================
var s2Collection = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(aoi)
  .filterDate('2025-01-01', '2025-12-31')
  .map(maskS2clouds)
  .map(addIndices)
  .map(function(img) { return img.updateMask(croplandMask); });

var s1Collection = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(aoi)
  .filterDate('2025-01-01', '2025-12-31')
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'))
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VH'))
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filter(ee.Filter.eq('orbitProperties_pass', 'DESCENDING'))
  .map(function(img) { 
    var ratio = img.select('VV').subtract(img.select('VH')).rename('VV_VH');
    return img.select(['VV', 'VH']).addBands(ratio).updateMask(croplandMask); 
  });

// =============================================================================
// 5. PARAMETRY WIZUALIZACJI I SŁOWNIK MIESIĘCY
// =============================================================================
var visParams = {
  'NDVI':   {min: 0.1, max: 0.85, palette: ['CE7E45', 'DF923D', 'F1B555', 'FCD163', '99B718', '74A901', '66A000', '529400', '3E8601', '207401']},
  'NDMI':   {min: -0.2, max: 0.5, palette: ['d73027', 'fc8d59', 'fee090', 'e0f3f8', '91bfdb', '4575b4']}, 
  'EVI':    {min: 0.0, max: 0.8,  palette: ['FFFFFF', 'CE7E45', 'DF923D', 'F1B555', 'FCD163', '99B718', '74A901', '66A000', '529400']},
  'MSAVI2': {min: 0.0, max: 0.7,  palette: ['FFFFFF', 'CE7E45', 'DF923D', 'F1B555', 'FCD163', '99B718', '74A901', '66A000']}
};

var monthsDict = {
  'Styczeń': 1, 'Luty': 2, 'Marzec': 3, 'Kwiecień': 4, 'Maj': 5, 'Czerwiec': 6,
  'Lipiec': 7, 'Sierpień': 8, 'Wrzesień': 9, 'Październik': 10, 'Listopad': 11, 'Grudzień': 12
};

// =============================================================================
// 6. UI: PRAWY PANEL I LEGENDA W POZIOMIE
// =============================================================================
var controlPanel = ui.Panel({style: {position: 'top-right', width: '300px', padding: '10px'}});
controlPanel.add(ui.Label('Wybór Okna Czasowego', {fontWeight: 'bold', fontSize: '16px'}));
var monthSelect = ui.Select({items: Object.keys(monthsDict), value: 'Maj', style: {width: '260px'}});

function updateMapLayers() {
  var selectedMonthName = monthSelect.getValue();
  var monthNum = monthsDict[selectedMonthName];
  var startDate = ee.Date.fromYMD(2025, monthNum, 1);
  var endDate = startDate.advance(1, 'month');
  var monthlyCol = s2Collection.filterDate(startDate, endDate);
  
  var safeCol = ee.ImageCollection(ee.Algorithms.If(
    monthlyCol.size().eq(0),
    ee.ImageCollection([ee.Image.constant([0, 0, 0, 0]).rename(['NDVI', 'NDMI', 'EVI', 'MSAVI2']).updateMask(0)]),
    monthlyCol
  ));
  
  var composite = safeCol.median().clip(aoi);
  
  Map.layers().set(2, ui.Map.Layer(composite.select('MSAVI2'), visParams['MSAVI2'], 'MSAVI2 (' + selectedMonthName + ')', false));
  Map.layers().set(3, ui.Map.Layer(composite.select('EVI'), visParams['EVI'], 'EVI (' + selectedMonthName + ')', false));
  Map.layers().set(4, ui.Map.Layer(composite.select('NDMI'), visParams['NDMI'], 'NDMI (' + selectedMonthName + ')', false));
  Map.layers().set(5, ui.Map.Layer(composite.select('NDVI'), visParams['NDVI'], 'NDVI (' + selectedMonthName + ')', true));
}

monthSelect.onChange(updateMapLayers);
controlPanel.add(monthSelect);
Map.add(controlPanel);
updateMapLayers();

var legendPanel = ui.Panel({style: {position: 'bottom-right', padding: '10px', backgroundColor: 'rgba(255,255,255,0.9)'}});
legendPanel.add(ui.Label('Legenda Wskaźników', {fontWeight: 'bold', fontSize: '14px', margin: '0 0 8px 0'}));

function createColorBar(title, vis) {
  var lon = ee.Image.pixelLonLat().select('longitude');
  var gradient = lon.multiply((vis.max - vis.min) / 100.0).add(vis.min);
  var legendImg = gradient.visualize(vis);
  
  var thumb = ui.Thumbnail({
    image: legendImg, params: {bbox: '0,0,100,10', dimensions: '150x15'}, style: {margin: '0 5px', padding: '0'}
  });
  
  return ui.Panel({
    widgets: [
      ui.Label(title, {fontSize: '11px', fontWeight: 'bold', width: '100px', margin: '0'}),
      ui.Label(String(vis.min), {fontSize: '11px', margin: '0 5px 0 0'}),
      thumb,
      ui.Label(String(vis.max), {fontSize: '11px', margin: '0 0 0 5px'})
    ],
    layout: ui.Panel.Layout.Flow('horizontal'), style: {margin: '6px 0'} 
  });
}

legendPanel.add(createColorBar('NDVI (Kondycja)', visParams['NDVI']));
legendPanel.add(createColorBar('NDMI (Woda)', visParams['NDMI']));
legendPanel.add(createColorBar('EVI (Biomasa)', visParams['EVI']));
legendPanel.add(createColorBar('MSAVI2 (Wschody)', visParams['MSAVI2']));
Map.add(legendPanel);

// =============================================================================
// 7. UI: LEWY PANEL (WYKRESY + DYNAMICZNE CZYTANIE ATRYBUTÓW)
// =============================================================================
var inspectorPanel = ui.Panel({style: {width: '450px', padding: '10px'}});
ui.root.insert(0, inspectorPanel); 

inspectorPanel.add(ui.Label('Precyzyjna Analiza Pola', {fontWeight: 'bold', fontSize: '18px', margin: '0 0 10px 0'}));
inspectorPanel.add(ui.Label('Kliknij w obręb pola na mapie, aby wygenerować wykresy i odczytać dane wektorowe.'));

Map.onClick(function(coords) {
  var point = ee.Geometry.Point(coords.lon, coords.lat);
  var samplingRegion = point.buffer(10); 
  
  inspectorPanel.clear();
  inspectorPanel.add(ui.Label({value: 'Weryfikacja wybranego pola i pobieranie atrybutów...', style: {color: 'gray'}}));
  
  var checkCrop = croplandMask.unmask(0).reduceRegion({reducer: ee.Reducer.first(), geometry: point, scale: 10}).values().get(0);
  
  checkCrop.evaluate(function(isCrop) {
    if (isCrop === 1) {
      
      // NOWOŚĆ: Pobieranie i generowanie tabeli atrybutów do UI
      var clickedField = polaAOI.filterBounds(point);
      
      clickedField.evaluate(function(featureCol) {
        inspectorPanel.clear();
        
        // Budowa ramki na atrybuty
        if (featureCol.features.length > 0) {
          var props = featureCol.features[0].properties;
          
          var attrPanel = ui.Panel({
            style: {padding: '8px', backgroundColor: '#f0f8ff', border: '1px solid #4a90e2', margin: '0 0 10px 0'}
          });
          attrPanel.add(ui.Label('Atrybuty z Twojego Shapefile:', {fontWeight: 'bold', fontSize: '14px', color: '#104e8b', margin: '0 0 5px 0'}));
          
          // Pętla przechodząca przez wszystkie kolumny w shapefile
          Object.keys(props).forEach(function(key) {
            // Ignorowanie technicznych atrybutów generowanych przez GEE
            if (key !== 'system:index' && key !== 'style') {
              attrPanel.add(ui.Label(key + ': ' + props[key], {fontSize: '12px', margin: '1px 0'}));
            }
          });
          
          inspectorPanel.add(attrPanel);
        } else {
          inspectorPanel.add(ui.Label('Nie odnaleziono atrybutów wektora.', {color: 'orange'}));
        }

        inspectorPanel.add(ui.Label({value: 'Generowanie danych satelitarnych...', style: {color: 'blue', fontSize: '12px'}}));
        
        // Wykresy
        var vegData = s2Collection.select(['NDVI', 'NDMI', 'EVI', 'MSAVI2']).map(function(img) {
          var stats = img.reduceRegion({reducer: ee.Reducer.mean(), geometry: samplingRegion, scale: 10, maxPixels: 1e4});
          return ee.Feature(null, stats).set('system:time_start', img.get('system:time_start'));
        }).filter(ee.Filter.notNull(['NDVI'])); 
        
        var indicesChart = ui.Chart.feature.byFeature({
          features: vegData, xProperty: 'system:time_start', yProperties: ['NDVI', 'NDMI', 'EVI', 'MSAVI2']
        }).setChartType('LineChart').setOptions({
          title: 'Optyka: Dynamika Wskaźników (S2)',
          vAxis: {title: 'Wartość'}, hAxis: {title: 'Data', format: 'dd.MM'},
          interpolateNulls: true, lineWidth: 2, pointSize: 3,
          series: { 0: {color: 'green'}, 1: {color: 'blue'}, 2: {color: 'purple'}, 3: {color: 'orange'} }
        });

        var radarChart = ui.Chart.image.series({
          imageCollection: s1Collection.select(['VV', 'VH', 'VV_VH']),
          region: samplingRegion, reducer: ee.Reducer.mean(), scale: 10, xProperty: 'system:time_start'
        }).setOptions({
          title: 'Radar: Struktura, Wilgotność i Wskaźnik (S1)',
          vAxis: {title: 'Wartość [dB]'}, hAxis: {title: 'Data', format: 'dd.MM'},
          lineWidth: 2, pointSize: 2,
          series: { 0: {color: '#d62728', labelInLegend: 'VV'}, 1: {color: '#7f7f7f', labelInLegend: 'VH'}, 2: {color: '#8c564b', labelInLegend: 'Stosunek (VV-VH)'} }
        });

        inspectorPanel.add(ui.Label({value: 'Współrzędne: ' + coords.lon.toFixed(4) + ', ' + coords.lat.toFixed(4), style: {fontSize: '11px', color: 'gray'}}));
        inspectorPanel.add(indicesChart);
        inspectorPanel.add(radarChart);
      });
      
    } else {
      inspectorPanel.clear();
      inspectorPanel.add(ui.Label('Kliknięto poza plikiem shapefile (Brak uprawy).', {fontWeight: 'bold', color: 'red'}));
    }
  });
});

