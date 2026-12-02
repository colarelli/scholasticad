<?php
// Stub file per uso locale di SugarCAD
// Questo file è necessario per evitare errori 404 quando Blockly cerca di fare chiamate AJAX
// In un ambiente locale, queste chiamate non sono necessarie

header('Content-Type: application/json');

// Gestisce le richieste di salvataggio forme
if (isset($_POST['act']) && $_POST['act'] == 'saveShape') {
    // In modalità locale, non salviamo realmente ma ritorniamo una risposta valida
    echo json_encode([
        'resp' => 'ok',
        'shapeId' => '',
        'message' => 'Local mode - shape not saved'
    ]);
} else {
    // Risposta generica per altre chiamate
    echo json_encode(['status' => 'ok', 'message' => 'Local mode']);
}
?>
