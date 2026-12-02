const REF07 = null;

function drawExample(architectural) {
    const canvas = document.createElement('canvas');
    canvas.width = 680;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, '#47799f');
    sky.addColorStop(1, '#e2e9dd');
    ctx.fillStyle = architectural ? sky : '#eee6d4';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (architectural) {
        ctx.fillStyle = '#b18363';
        ctx.fill(new Path2D('M90 216 L340 78 L590 216 V444 H90 Z'));
        ctx.fillStyle = '#76584b';
        for (let y = 232; y < 438; y += 18) {
            ctx.fillRect(91, y, 498, 2);
            for (let x = 112 + (y % 36); x < 586; x += 42) ctx.fillRect(x, y, 2, 18);
        }
        ctx.fillStyle = '#503831';
        ctx.fill(new Path2D('M270 444 V325 A70 70 0 0 1 410 325 V444 Z'));
        ctx.fillStyle = '#f1d8aa';
        ctx.beginPath();
        ctx.arc(340, 205, 29, 0, 2 * Math.PI);
        ctx.fill();
    } else {
        ctx.fillStyle = '#376b74';
        ctx.fill(new Path2D('M90 382 L278 96 L455 382 Z'));
        ctx.fillStyle = '#ad6044';
        ctx.beginPath();
        ctx.arc(462, 232, 114, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = '#26394c';
        ctx.fillRect(341, 280, 150, 104);
    }
    return canvas.toDataURL('image/png');
}

const DATA = {
    disegno: {name: labSource("geometric.drawing"), image: drawExample(false)},
    'facciata-sintetica': {name: labSource("synthetic.fa.ade"), image: drawExample(true)}
};
