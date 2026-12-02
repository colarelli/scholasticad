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

$(document).ready(function(){
	$.material.init();	
	
	if($(".change-pwd").length > 0){
		if($(".change-pwd").is(":checked")){
			$(".change-pwd-group").show();			
		}else{
			$(".change-pwd-group").hide();			
		}
	}
	
	$("#pic").on("change",function(){
		handleFileSelect(event);
		//console.log($(this)[0].files);
		//var reader = new FileReader();
	});
	
	$(".change-pwd").on("touchtsart click",function(){
		event.stopPropagation();
		console.log($(this).is(":checked"));
		if($(this).is(":checked")){
			$(".change-pwd-group").show();			
		}else{
			$(".change-pwd-group").hide();			
		}
		
	});
});

function handleFileSelect(evt) {
	var files = evt.target.files; // FileList object

	for (var i = 0, f; f = files[i]; i++) {
	// Only process image files.
		if (!f.type.match('image.*')) {
			continue;
		}

		var reader = new FileReader();
		reader.onload = (function(theFile) {
			console.log(theFile);
			
			return function(e) {
				if(theFile.size > 153600){
					alert(ScholastiCADI18n.t("file.imageTooLarge150Kb"));
				}else{
					$(".profile-img").css('background-image', 'url(' + e.target.result + ')');
					$("#ghostpic").val(e.target.result);
				}
			};
		})(f);

// Read in the image file as a data URL.
		reader.readAsDataURL(f);
	}
}