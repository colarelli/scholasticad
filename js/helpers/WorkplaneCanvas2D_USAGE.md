# WorkplaneCanvas2D - Guida all'uso

## Panoramica

`WorkplaneCanvas2D` è una libreria condivisa per gestire il canvas 2D avanzato con:
- Sistema di coordinate mondo (cm) con conversioni automatiche
- Viewport con zoom e pan (rotellina mouse + tasto destro)
- Griglia dinamica (linee ogni cm e mm)
- Visualizzazione workplane con dimensioni sui bordi
- API semplice e flessibile per personalizzazioni

## Utilizzo Base

### 1. Inizializzazione

```javascript
// Nel controller Angular
$scope.canvas2D = new WorkplaneCanvas2D({
    canvasId: 'lathe-canvas',
    canvasSelector: '#lathe-geometry-panel .draw-shape-area .canvas',
    gridSize: {
        w: 250,  // mm
        h: 190   // mm
    },
    viewport: {
        zoom: 4.0,
        minZoom: 0.1,
        maxZoom: 10.0
    },
    onRedraw: function(context, helpers) {
        // Qui disegni il tuo contenuto personalizzato
        // Es: profilo, vertici, ecc.
        drawProfile(context, helpers);
    },
    customDraw: {
        centerLine: true  // Per lathe: mostra linea centrale (asse rotazione)
    }
});

// Inizializza quando il panel si apre
$scope.$on("initDrawerLathe", function() {
    $scope.canvas2D.init();
});
```

### 2. Disegno Personalizzato

Nel callback `onRedraw`, puoi disegnare il tuo contenuto:

```javascript
onRedraw: function(context, helpers) {
    var screenToWorld = helpers.screenToWorld;
    var worldToScreen = helpers.worldToScreen;
    
    // Esempio: disegna punti del profilo
    context.strokeStyle = "#666";
    context.lineWidth = 2;
    
    for(var i = 0; i < profilePoints.length; i++) {
        var point = profilePoints[i];
        // Converti da coordinate mondo (cm) a pixel
        var screen = worldToScreen(point.x, point.y);
        
        context.beginPath();
        context.arc(screen.x, screen.y, 3, 0, Math.PI * 2);
        context.fill();
    }
}
```

### 3. Gestione Eventi Mouse

```javascript
// Nel controller, aggiungi event handlers al canvas
var canvas = $scope.canvas2D.getCanvas();

$(canvas).on('mousedown', function(e) {
    if(e.button === 0) { // Click sinistro
        var worldCoords = $scope.canvas2D.screenToWorld(
            e.originalEvent.offsetX,
            e.originalEvent.offsetY
        );
        
        // Aggiungi punto in coordinate mondo (cm)
        addPoint(worldCoords.x, worldCoords.y);
        
        // Ridisegna
        $scope.canvas2D.redraw();
    }
});
```

### 4. Zoom Programmatico

```javascript
// Zoom in
$scope.canvas2D.zoom('+');

// Zoom out
$scope.canvas2D.zoom('-');

// Reset viewport
$scope.canvas2D.resetViewport();
```

## Migrazione da Codice Esistente

### Freehand Controller

Il freehand controller può essere migrato gradualmente:

1. **Sostituire viewport manuale**:
```javascript
// PRIMA
$scope.viewport = { zoom: 4.0, ... };
$scope.screenToWorld = function(x, y) { ... };
$scope.worldToScreen = function(x, y) { ... };

// DOPO
$scope.canvas2D = new WorkplaneCanvas2D({
    canvasId: 'freehand-canvas',
    canvasSelector: '#freehand-geometry-panel .draw-shape-area .canvas',
    gridSize: $scope.$parent.gridSize,
    onRedraw: function(ctx, helpers) {
        // Disegna pathPieces usando helpers.worldToScreen
    }
});
```

2. **Sostituire setupViewportHandlers**:
   - La libreria gestisce già zoom/pan automaticamente

3. **Sostituire redraw()**:
   - Usa `canvas2D.redraw()` che chiama automaticamente `onRedraw`

### Lathe Controller

Esempio completo per lathe:

```javascript
$scope.canvas2D = new WorkplaneCanvas2D({
    canvasId: 'lathe-canvas',
    canvasSelector: '#lathe-geometry-panel .draw-shape-area .canvas',
    gridSize: $scope.$parent.gridSize,
    customDraw: {
        centerLine: true  // Mostra linea centrale (asse rotazione)
    },
    onRedraw: function(context, helpers) {
        // Disegna profilo
        context.strokeStyle = "#666";
        context.lineWidth = 2;
        
        for(var p = 0; p < $scope.profilePoints.length; p++) {
            if($scope.profilePoints[p] && $scope.profilePoints[p].length > 0) {
                context.beginPath();
                var first = helpers.worldToScreen(
                    $scope.profilePoints[p][0].x,
                    $scope.profilePoints[p][0].y
                );
                context.moveTo(first.x, first.y);
                
                for(var i = 1; i < $scope.profilePoints[p].length; i++) {
                    var point = helpers.worldToScreen(
                        $scope.profilePoints[p][i].x,
                        $scope.profilePoints[p][i].y
                    );
                    context.lineTo(point.x, point.y);
                }
                context.stroke();
            }
        }
    }
});

// In initPreview()
$scope.canvas2D.init();

// In addClick()
$scope.addClick = function(x, y, dragging) {
    var worldCoords = $scope.canvas2D.screenToWorld(x, y);
    // Salva in coordinate mondo (cm)
    $scope.profilePoints[$scope.profilePointsIndex].push({
        x: worldCoords.x,
        y: worldCoords.y
    });
    $scope.canvas2D.redraw();
};
```

## Vantaggi

1. **Codice condiviso**: Una sola implementazione per tutte le modalità
2. **Manutenzione facile**: Bug fix e miglioramenti in un solo posto
3. **Consistenza**: Stessa UX in tutte le modalità
4. **Leggero**: Solo ~400 righe, nessuna dipendenza esterna
5. **Flessibile**: Facile personalizzare per esigenze specifiche

## API Completa

### Metodi Pubblici

- `init()` - Inizializza il canvas
- `redraw()` - Ridisegna tutto
- `screenToWorld(x, y)` - Converti pixel → cm
- `worldToScreen(x, y)` - Converti cm → pixel
- `zoom(direction)` - Zoom in/out ('+' o '-')
- `resetViewport()` - Reset zoom e pan
- `getViewport()` - Ottieni stato viewport
- `getCanvas()` - Ottieni elemento canvas
- `getContext()` - Ottieni contesto 2D
- `setGridSize(size)` - Aggiorna dimensioni workplane

### Opzioni CustomDraw

- `centerLine: true` - Mostra linea verticale centrale (per lathe)

## Note

- Le coordinate mondo sono sempre in **cm**, centrate sull'origine (0,0)
- Le coordinate pixel hanno origine in alto a sinistra
- Il viewport gestisce automaticamente zoom (rotellina) e pan (tasto destro)
- La griglia viene disegnata solo all'interno del workplane
- Le dimensioni sui bordi mostrano sempre valori in mm

