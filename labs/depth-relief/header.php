<?php
require_once __DIR__ . '/../../includes/header-icons.php';
$assetRoot = $offlineKit ? '' : '../../';
$commands = [
    ['undo', 'undo', 'undo.last.change'],
    ['redo', 'redo', 'header.redo'],
    ['newProject', 'new-project', 'header.new'],
    ['advancedToggle10', 'preferences', 'show.or.hide.advanced.settings'],
    ['projectMenu', 'save-local', 'header.files'],
    ['saveSTL', 'export', 'export.stl'],
    ['fullscreen', 'fullscreen', 'header.fullscreen'],
];
?>
<style>@font-face{font-family:LabLato;src:url('<?= $assetRoot ?>fonts/lato/Lato-Light.ttf') format('truetype');font-weight:300;font-display:swap}</style>
<header class="lab-navbar">
    <div class="navbar-header">
        <a class="header-brand-mark" aria-label="ScholastiCAD" <?php if (!$offlineKit): ?>href="../../" target="_blank" rel="noopener"<?php endif; ?>>
            <img src="<?= $assetRoot ?>img/logo-schad.png" alt="">
            <span class="navbar-brand"><span>S</span>chad</span>
        </a>
        <input id="projectName" maxlength="80" autocomplete="off" data-lab-placeholder="header.untitled" data-lab-aria-label="header.name">
    </div>
    <div class="main-actions">
        <?php foreach ($commands as [$id, $icon, $label]): ?>
        <button id="<?= $id ?>" type="button" class="menu-shortlinks <?= $icon ?>-icon"
            data-lab-title="<?= $label ?>" data-lab-aria-label="<?= $label ?>"
            <?php if (in_array($id, ['undo','redo','saveSTL'], true)): ?>disabled<?php endif; ?>
            <?php if (in_array($id, ['newProject','projectMenu'], true)): ?>aria-haspopup="dialog"<?php endif; ?>
            <?php if ($id === 'advancedToggle10'): ?>aria-pressed="false"<?php endif; ?>>
            <?php scholasticad_header_icon($icon); ?>
            <?php if ($id === 'fullscreen') scholasticad_header_icon('fullscreen-exit'); ?>
        </button>
        <?php endforeach; ?>
        <div class="header-sociotechnical-group">
            <?php foreach (['journal'=>'journal.title','collaboration'=>'header.exchange','classroom'=>'header.classroom'] as $icon=>$label): ?>
            <button type="button" id="lab-<?= $icon ?>" data-lab-title="<?= $label ?>" data-lab-aria-label="<?= $label ?>"
                aria-haspopup="dialog">
                <?php scholasticad_header_icon($icon); scholasticad_header_icon($icon . '-hover'); ?>
            </button>
            <?php endforeach; ?>
        </div>
    </div>
    <div class="navbar-user">
        <a class="scholafabra-link" <?php if (!$offlineKit): ?>href="https://scholafabra.com/" target="_blank" rel="noopener"<?php endif; ?>>
            <?php if (!$offlineKit): ?><span data-lab-text="header.go"></span><?php endif; ?>
            <img src="<?= $assetRoot ?>img/schola-fabra-link.png" alt="Schola Fabra">
        </a>
    </div>
</header>
<dialog class="lab-command" id="newDialog" aria-labelledby="newTitle">
    <h2 id="newTitle" data-lab-text="header.new"></h2>
    <p data-lab-text="header.start"></p>
    <form method="dialog" class="controlrow">
        <button value="image" class="primary" data-lab-text="upload.file"></button>
        <button value="sample" data-lab-text="geometric.drawing"></button>
        <button value="cancel" data-lab-text="project.close" autofocus></button>
    </form>
</dialog>
<dialog class="lab-command" id="exchangeDialog" aria-labelledby="exchangeTitle">
    <h2 id="exchangeTitle" data-lab-text="header.exchange"></h2>
    <p data-lab-text="header.transfer"></p>
    <p data-lab-text="project.privacy"></p>
    <form method="dialog" class="controlrow">
        <button value="project" class="primary" data-lab-text="project.menu"></button>
        <button value="stl" data-lab-text="export.stl"></button>
        <button value="cancel" data-lab-text="project.close"></button>
    </form>
</dialog>
<dialog class="lab-command" id="classDialog" aria-labelledby="classTitle">
    <h2 id="classTitle" data-lab-text="header.classroom"></h2>
    <p data-lab-text="header.exercise"></p>
    <p data-lab-text="header.offline"></p>
    <form method="dialog" class="controlrow">
        <button value="lesson" class="primary" data-lab-text="lesson.title"></button>
        <button value="kit" hidden data-lab-text="kit.title"></button>
        <button value="cancel" data-lab-text="project.close"></button>
    </form>
</dialog>

<dialog id="labDiary" aria-labelledby="diaryTitle">
    <div class="controlrow">
        <h2 id="diaryTitle" data-lab-text="journal.title"></h2>
        <button id="printDiary" data-lab-text="journal.print"></button>
        <button id="closeDiary" data-lab-text="journal.close"></button>
    </div>
    <form id="writeNote">
        <label data-lab-text="journal.authors" for="noteAuthors"></label>
        <input id="noteAuthors" maxlength="160" required>
        <label data-lab-text="journal.prompt" for="noteText"></label>
        <textarea id="noteText" maxlength="4000" rows="4" required></textarea>
        <div class="controlrow">
            <button class="primary" id="addNote" data-lab-text="journal.save"></button>
            <button type="button" id="cancelNote" hidden data-lab-text="journal.cancel"></button>
            <span id="noteError" role="alert"></span>
        </div>
        <p data-lab-text="journal.privacy"></p>
    </form>
    <section id="notes"></section>
</dialog>
