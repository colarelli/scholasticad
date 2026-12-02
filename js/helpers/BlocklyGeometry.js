/**   Software di modellazione 3D ScholastiCAD
 *    
 *    Basato su: SugarCAD - Copyright (C) 2017 Alessandro Ferrini (INDIRE) - a.ferrini@indire.it
 *    ScholastiCAD - Copyright (C) 2026 Stefano Colarelli - stefano.colarelli@educational.city
 *    Licenza: GNU Affero General Public License v3
 *    Vedi LIBRERIE_E_LICENZE.md per dettagli completi su licenze e riferimenti
 *
 *    This program is free software: you can redistribute it and/or modify
 *    it under the terms of the GNU Affero General Public License as
 *    published by the Free Software Foundation, either version 3 of the
 *    License, or (at your option) any later version.
 *
 *    This program is distributed in the hope that it will be useful,
 *    but WITHOUT ANY WARRANTY; without even the implied warranty of
 *    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *    GNU Affero General Public License for more details.
 *
 *    You should have received a copy of the GNU Affero General Public License
 *    along with this program.  If not, see <http://www.gnu.org/licenses/>.
**/

THREE.BlocklyGeometry = function( geometry,params ) {
    THREE.Geometry.call( this );
    this.copy(geometry);
    this.type = 'BlocklyGeometry';
    
    for(prop in params){
        this[prop] = params[prop];	
    }
}

THREE.BlocklyGeometry.prototype = Object.create( THREE.Geometry.prototype );
THREE.BlocklyGeometry.prototype.constructor = THREE.BlocklyGeometry;

THREE.BlocklyGeometry.prototype.toJSON = function(){
	var data = THREE.Geometry.prototype.toJSON.call( this );
	data.geometryId = this.geometryId;
	data.geometryColor = this.geometryColor;
	data.geometryName = this.geometryName;
	data.center_on_plane = this.center_on_plane;
	data.blocks = this.blocks;
	return data;
}