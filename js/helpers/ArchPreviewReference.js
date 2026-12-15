/* Visual references in the original extrusion frame, owned by the preview. */
const ScholastiCADArchPreviewReference = (() => {
    const ink = 0xa04712;

    function build(model, drawing, feature, sector, mesh, parts) {
        const group = new THREE.Group();
        group.name = 'arch-preview-reference';
        group.userData.feature = feature;
        const owned = new Set();
        const halfDepth = model.recipe.depth / 2;
        const material = new THREE.MeshLambertMaterial({
            color: ink, emissive: 0x321205, side: THREE.DoubleSide, polygonOffset: true,
            polygonOffsetFactor: -2, polygonOffsetUnits: -2
        });
        owned.add(material);

        function line(points, section = false, colorInk = ink, dashed = false) {
            const geometry = new THREE.LineGeometry();
            geometry.setPositions(points.flatMap(point => point.toArray()));
            owned.add(geometry);
            for (const [color, linewidth] of [[0xffffff, 5], [colorInk, 3]]) {
                const style = new THREE.LineMaterial({
                    color, linewidth, depthTest: !section, depthWrite: false,
                    polygonOffset: !section, polygonOffsetFactor: -3, polygonOffsetUnits: -3
                });
                owned.add(style);
                const stroke = new THREE.Line2(geometry, style);
                if (dashed) {
                    style.defines.USE_DASH = '';
                    style.dashSize = 3;
                    style.gapSize = 2;
                    stroke.computeLineDistances();
                }
                stroke.renderOrder = color === colorInk ? 4 : 3;
                stroke.onBeforeRender = renderer => {
                    const canvas = renderer.domElement;
                    style.resolution.set(Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight));
                };
                group.add(stroke);
            }
        }

        function point({x, y}, z) {
            return new THREE.Vector3(x, y, z);
        }
        function fromDrawing(x, y) {
            return {x: (x - drawing.x0) / drawing.scale, y: (drawing.y0 - y) / drawing.scale};
        }
        function ends(segment) {
            return [fromDrawing(segment.x1, segment.y1), fromDrawing(segment.x2, segment.y2)];
        }
        function dot(p) {
            const geometry = new THREE.BufferGeometry().setFromPoints([point(p, 0)]);
            owned.add(geometry);
            for (const [color, size] of [[0xffffff, 10], [ink, 7]]) {
                const style = new THREE.PointsMaterial({color, size, sizeAttenuation: false, depthTest: false, depthWrite: false});
                owned.add(style);
                const marker = new THREE.Points(geometry, style);
                marker.renderOrder = color === ink ? 6 : 5;
                group.add(marker);
            }
        }
        function sectionSegment(segment, markEnds = false) {
            const endpoints = ends(segment);
            line(endpoints.map(p => point(p, 0)), true);
            if (markEnds) endpoints.forEach(dot);
        }
        function rims(points, color, dashed) {
            for (const z of [-halfDepth, halfDepth]) line(points.map(p => point(p, z)), false, color, dashed);
        }
        function skin(points, tint = material, color, dashed) {
            const geometry = new THREE.Geometry();
            for (const z of [-halfDepth, halfDepth]) {
                geometry.vertices.push(...points.map(p => point(p, z)));
            }
            const n = points.length;
            for (let i = 0; i < n - 1; i++) {
                geometry.faces.push(new THREE.Face3(i, i + 1, n + i), new THREE.Face3(i + 1, n + i + 1, n + i));
            }
            geometry.computeFaceNormals();
            owned.add(geometry);
            group.add(new THREE.Mesh(geometry, tint));
            rims(points, color, dashed);
        }
        const {count} = model.recipe;
        switch (feature) {
            case 'intrados':
            case 'extrados':
                skin(model[feature]);
                break;
            case 'curvature':
            case 'curvatureSide':
            case 'curvatureUpper': {
                const upperInk = 0x156b69;
                const upper = material.clone();
                upper.color.setHex(upperInk);
                upper.emissive.setHex(0x062828);
                owned.add(upper);
                for (const reference of drawing.curvatureGroups) {
                    if (feature !== 'curvature' && feature !== reference.id) continue;
                    const isUpper = reference.id === 'curvatureUpper';
                    reference.pieces.forEach(points => skin(points, isUpper ? upper : material,
                        isUpper ? upperInk : ink, isUpper));
                }
                break;
            }
            case 'voussoir':
            case 'keySector': {
                const index = feature === 'keySector' ? drawing.keyPart : sector ?? drawing.exampleSector;
                const part = parts ? parts[index] : mesh;
                if (part) group.add(new THREE.Mesh(part.geometry, material));
                break;
            }
            case 'joints':
            case 'crownJoint':
            case 'sectorAngle': {
                const joints = feature === 'crownJoint' ? [drawing.joints[count / 2 - 1]] : drawing.joints;
                joints.filter(Boolean).forEach(joint => rims(ends(joint)));
                break;
            }
            case 'center':
            case 'foci':
                drawing.centers.filter(center => center.label.startsWith(feature === 'foci' ? 'F' : 'O'))
                    .forEach(center => dot(fromDrawing(center.x, center.y)));
                break;
            case 'angle':
                drawing.guideLines.filter(guide => guide.angleSide).forEach(guide => sectionSegment(guide));
                drawing.angleMarks.forEach(mark =>
                    line(mark.points.map(([x, y]) => point(fromDrawing(x, y), 0)), true));
                break;
            case 'outerSize':
                rims([...model.profile, model.profile[0]]);
                break;
            case 'tangency':
            case 'tangentPoint':
                drawing.tangentPoints.forEach(({x, y}) => {
                    const p = fromDrawing(x, y);
                    if (feature === 'tangency') line([point(p, -halfDepth), point(p, halfDepth)], false, ink, true);
                    dot(p);
                });
                if (feature === 'tangency') drawing.guideLines.filter(guide => guide.feature === 'tangency')
                    .forEach(guide => sectionSegment(guide));
                break;
            case 'radius':
            case 'axes':
            case 'cusp':
                drawing.guideLines.filter(guide => guide.feature === feature)
                    .forEach(guide => sectionSegment(guide, true));
                break;
            default: {
                const segment = drawing.measureSegments[feature];
                if (segment) sectionSegment(segment, feature !== 'spring');
                break;
            }
        }
        group.userData.dispose = () => owned.forEach(resource => resource.dispose());
        return group;
    }

    return {build};
})();
