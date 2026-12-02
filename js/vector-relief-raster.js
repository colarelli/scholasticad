'use strict';

function reliefPaletteBounds(trace) {
    const bounds = trace.palette.map(()=>null);
    for (const {color,rings} of trace.regions) {
        const box = bounds[color] ||= [1,1,0,0];
        for (const ring of rings) {
            for (const [x,y] of ring) {
                box[0] = Math.min(box[0],x/trace.width);
                box[1] = Math.min(box[1],y/trace.height);
                box[2] = Math.max(box[2],x/trace.width);
                box[3] = Math.max(box[3],y/trace.height);
            }
        }
    }
    return bounds;
}

function matchReliefPalette(previous, colors, bounds = [], fallback = []) {
    const entries = colors.map((color,index)=>({color,
        height:Math.round(12*(colors.length-index)/colors.length)/2,bounds:bounds[index]}));
    const assigned = new Set();
    const available = new Set(previous);
    for (const entry of entries) {
        const prior = [...available].find(candidate=>candidate.color === entry.color);
        if (!prior) continue;
        entry.height = prior.height;
        available.delete(prior);
        assigned.add(entry);
    }
    const rgb = ({color}) => color.slice(1).match(/../g).map(value=>parseInt(value,16));
    const distance = (first,second) => {
        const firstBox = first.bounds, secondBox = second.bounds;
        if (firstBox && secondBox && Math.max(firstBox[0]-secondBox[2],secondBox[0]-firstBox[2],
            firstBox[1]-secondBox[3],secondBox[1]-firstBox[3]) > .03) return Infinity;
        const [r,g,b] = rgb(first), [rr,gg,bb] = rgb(second);
        return Math.hypot(r-rr,g-gg,b-bb);
    };
    const nearest = (source,candidates) => {
        const [first,second] = candidates.map(candidate=>({candidate,distance:distance(source,candidate)}))
            .sort((a,b)=>a.distance-b.distance);
        return first && first.distance <= 22 && (!second || second.distance-first.distance >= 10) ?
            first.candidate : null;
    };
    const remaining = entries.filter(entry=>!assigned.has(entry));
    for (const entry of remaining) {
        const prior = nearest(entry,[...available]);
        if (!prior || nearest(prior,remaining) !== entry) continue;
        entry.height = prior.height;
        assigned.add(entry);
    }
    for (const entry of remaining) {
        if (assigned.has(entry)) continue;
        const prior = fallback.find(candidate=>candidate.color===entry.color);
        if (!prior) continue;
        entry.height = prior.height;
        assigned.add(entry);
    }
    return {entries,unmatched:entries.length-assigned.size};
}

class ReliefRasterEditor {
    constructor(canvas, bitmap) {
        this.canvas = canvas;
        const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        this.ctx = canvas.getContext('2d', {willReadFrequently:true});
        this.ctx.imageSmoothingQuality = 'high';
        this.ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        this.initial = this.snapshot();
        this.history = [this.initial];
        this.index = 0;
        this.capacity = Math.max(3, Math.min(12, Math.floor(96 * 1024 * 1024 / this.initial.data.byteLength) - 1));
    }

    snapshot() {
        return this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    }

    commit(next = this.snapshot()) {
        if (next.data.every((value, i) => this.history[this.index].data[i] === value)) return false;
        this.history.splice(++this.index, Infinity, next);
        if (this.history.length > this.capacity) { this.history.shift(); this.index--; }
        return true;
    }

    restore(delta) {
        const next = this.index + delta;
        if (next < 0 || next >= this.history.length) return false;
        this.index = next;
        this.cancel();
        return true;
    }

    cancel() { this.ctx.putImageData(this.history[this.index], 0, 0); }
    reset() { this.ctx.putImageData(this.initial, 0, 0); return this.commit(this.initial); }

    point(event) {
        const rect = this.canvas.getBoundingClientRect();
        const coordinate = (value, start, span, size) => Math.max(0, Math.min(size - 1, (value - start) * size / span));
        return [coordinate(event.clientX,rect.left,rect.width,this.canvas.width),
            coordinate(event.clientY,rect.top,rect.height,this.canvas.height)];
    }

    stroke(a,b,settings) {
        const ctx = this.ctx;
        ctx.save();
        ctx.globalCompositeOperation = settings.tool === 'eraser' ? 'destination-out' : 'source-over';
        ctx.fillStyle = ctx.strokeStyle = settings.color;
        ctx.lineWidth = Number(settings.size);
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (a[0] === b[0] && a[1] === b[1]) {
            ctx.arc(a[0], a[1], ctx.lineWidth / 2, 0, 2 * Math.PI);
            ctx.fill();
        } else {
            ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
        }
        ctx.restore();
    }

    sample([x,y]) {
        const rgba = this.ctx.getImageData(Math.floor(x),Math.floor(y),1,1).data;
        if (!rgba[3]) return null;
        return '#' + Array.from(rgba.slice(0,3), channel => channel.toString(16).padStart(2,'0')).join('');
    }

    fill([x,y], settings) {
        const image = this.snapshot();
        const {width,height,data} = image;
        const origin = Math.floor(y) * width + Math.floor(x);
        const alpha = data[origin * 4 + 3];
        const target = [0,1,2].map(c => 255 + (data[origin * 4 + c] - 255) * alpha / 255);
        const rgb = settings.color.slice(1).match(/../g).map(c=>parseInt(c,16));
        const seen = new Uint8Array(width * height);
        const queue = new Int32Array(seen.length);
        let size = 0;
        function visit(index) {
            if (seen[index]) return;
            seen[index] = 1;
            const p = 4 * index;
            const a = data[p + 3] / 255;
            if (target.some((channel,c) => Math.abs(channel - (255 + (data[p+c] - 255) * a)) > settings.tolerance)) return;
            queue[size++] = index;
        }
        visit(origin);
        for (let i = 0; i < size; i++) {
            const index = queue[i], p = index * 4;
            data[p] = rgb[0]; data[p+1] = rgb[1]; data[p+2] = rgb[2]; data[p+3] = 255;
            if (index % width) visit(index-1);
            if (index % width < width-1) visit(index+1);
            if (index >= width) visit(index-width);
            if (index+width < seen.length) visit(index+width);
        }
        this.ctx.putImageData(image,0,0);
    }
}
