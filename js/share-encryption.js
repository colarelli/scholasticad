/**   Software di modellazione 3D ScholastiCAD
 *    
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

/**
 * Funzioni di crittografia per link condivisibili
 * Usa Web Crypto API nativa del browser (AES-GCM)
 */

(function() {
    'use strict';
    
    // Costanti
    const ENCRYPTION_ALGORITHM = 'AES-GCM';
    const KEY_LENGTH = 128; // 128 bit = 16 bytes
    const IV_LENGTH = 12;   // 12 bytes per AES-GCM
    
    /**
     * Genera una chiave di crittografia AES-GCM
     * @returns {Promise<string>} Chiave in formato base64
     */
    window.generateEncryptionKey = async function() {
        try {
            const key = await window.crypto.subtle.generateKey(
                {
                    name: ENCRYPTION_ALGORITHM,
                    length: KEY_LENGTH,
                },
                true, // extractable
                ['encrypt', 'decrypt']
            );
            
            // Esporta chiave come JWK e estrai il valore 'k' (base64url)
            const jwk = await window.crypto.subtle.exportKey('jwk', key);
            return jwk.k; // Base64url encoded key
        } catch (error) {
            console.error('Errore generazione chiave:', error);
            throw new Error('Impossibile generare chiave di crittografia');
        }
    };
    
    /**
     * Importa una chiave da stringa base64
     * @param {string} keyString - Chiave in formato base64
     * @param {string} usage - 'encrypt' o 'decrypt'
     * @returns {Promise<CryptoKey>}
     */
    function importKey(keyString, usage) {
        return window.crypto.subtle.importKey(
            'jwk',
            {
                alg: 'A128GCM',
                ext: true,
                k: keyString,
                key_ops: ['encrypt', 'decrypt'],
                kty: 'oct',
            },
            {
                name: ENCRYPTION_ALGORITHM,
                length: KEY_LENGTH,
            },
            false, // not extractable
            [usage]
        );
    }
    
    /**
     * Genera IV random
     * @returns {Uint8Array} IV di 12 bytes
     */
    function generateIV() {
        const iv = new Uint8Array(IV_LENGTH);
        window.crypto.getRandomValues(iv);
        return iv;
    }
    
    /**
     * Crittografa dati (progetto JSON o file binario)
     * @param {string|Uint8Array|ArrayBuffer} data - Dati da crittografare
     * @param {string} encryptionKey - Chiave in formato base64
     * @returns {Promise<{encryptedBuffer: ArrayBuffer, iv: Uint8Array}>}
     */
    window.encryptData = async function(data, encryptionKey) {
        try {
            // Converti dati in Uint8Array
            let dataArray;
            if (typeof data === 'string') {
                dataArray = new TextEncoder().encode(data);
            } else if (data instanceof Uint8Array) {
                dataArray = data;
            } else if (data instanceof ArrayBuffer) {
                dataArray = new Uint8Array(data);
            } else {
                throw new Error('Tipo dati non supportato per crittografia');
            }
            
            // Importa chiave
            const key = await importKey(encryptionKey, 'encrypt');
            
            // Genera IV
            const iv = generateIV();
            
            // Crittografa
            const encryptedBuffer = await window.crypto.subtle.encrypt(
                {
                    name: ENCRYPTION_ALGORITHM,
                    iv: iv,
                },
                key,
                dataArray
            );
            
            return {
                encryptedBuffer: encryptedBuffer,
                iv: iv
            };
        } catch (error) {
            console.error('Errore crittografia:', error);
            throw new Error('Impossibile crittografare i dati: ' + error.message);
        }
    };
    
    /**
     * Decrittografa dati
     * @param {ArrayBuffer|Uint8Array} encryptedData - Dati crittografati
     * @param {Uint8Array} iv - Initialization Vector
     * @param {string} decryptionKey - Chiave in formato base64
     * @returns {Promise<ArrayBuffer>} Dati decrittografati
     */
    window.decryptData = async function(encryptedData, iv, decryptionKey) {
        try {
            // Converti encryptedData in ArrayBuffer
            let encryptedBuffer;
            if (encryptedData instanceof Uint8Array) {
                // Se è un Uint8Array con offset, dobbiamo creare un nuovo ArrayBuffer
                if (encryptedData.byteOffset !== 0 || encryptedData.byteLength !== encryptedData.buffer.byteLength) {
                    // Crea un nuovo ArrayBuffer copiando solo i dati rilevanti
                    encryptedBuffer = encryptedData.buffer.slice(encryptedData.byteOffset, encryptedData.byteOffset + encryptedData.byteLength);
                } else {
                    encryptedBuffer = encryptedData.buffer;
                }
            } else if (encryptedData instanceof ArrayBuffer) {
                encryptedBuffer = encryptedData;
            } else {
                throw new Error('Tipo dati crittografati non supportato');
            }
            
            // Verifica formato chiave
            if (!decryptionKey || typeof decryptionKey !== 'string') {
                throw new Error('Chiave di decrittografia non valida');
            }
            
            // Verifica che l'IV sia esattamente 12 bytes
            if (iv.length !== 12) {
                throw new Error('IV deve essere esattamente 12 bytes, ricevuti: ' + iv.length);
            }
            
            // Importa chiave
            const key = await importKey(decryptionKey, 'decrypt');
            
            // Decrittografa
            const decryptedBuffer = await window.crypto.subtle.decrypt(
                {
                    name: ENCRYPTION_ALGORITHM,
                    iv: iv,
                },
                key,
                encryptedBuffer
            );
            return decryptedBuffer;
        } catch (error) {
            console.error('[decryptData] Errore decrittografia:', error);
            console.error('[decryptData] Nome errore:', error.name);
            console.error('[decryptData] Messaggio errore:', error.message);
            console.error('[decryptData] Stack:', error.stack);
            throw new Error('Impossibile decrittografare i dati. Verifica che la chiave sia corretta.');
        }
    };
    
    /**
     * Genera ID univoco per progetto (32 caratteri alfanumerici)
     * @returns {string}
     */
    window.generateShareId = function() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        const array = new Uint8Array(32); // 32 bytes per 32 caratteri
        window.crypto.getRandomValues(array);
        
        for (let i = 0; i < 32; i++) {
            result += chars[array[i] % chars.length];
        }
        
        return result; // Esattamente 32 caratteri
    };
    
    /**
     * Genera ID univoco per file (32 caratteri alfanumerici, come generateShareId)
     * @returns {string}
     */
    window.generateFileId = function() {
        return window.generateShareId();
    };
    
    /**
     * Converte una data URL (base64) in ArrayBuffer
     * @param {string} dataUrl - Data URL (es. "data:image/jpeg;base64,...")
     * @returns {Promise<ArrayBuffer>}
     */
    window.dataURLToArrayBuffer = async function(dataUrl) {
        try {
            // Estrai la parte base64 dalla data URL
            var base64String = dataUrl.split(',')[1];
            if (!base64String) {
                throw new Error('Data URL non valida');
            }
            
            // Decodifica base64 in stringa binaria
            var binaryString = atob(base64String);
            
            // Converti in ArrayBuffer
            var arrayBuffer = new ArrayBuffer(binaryString.length);
            var uint8Array = new Uint8Array(arrayBuffer);
            for (var i = 0; i < binaryString.length; i++) {
                uint8Array[i] = binaryString.charCodeAt(i);
            }
            
            return arrayBuffer;
        } catch (error) {
            console.error('Errore conversione data URL a ArrayBuffer:', error);
            throw new Error('Impossibile convertire data URL in ArrayBuffer');
        }
    };
    
    /**
     * Converte un ArrayBuffer in data URL (base64)
     * @param {ArrayBuffer} arrayBuffer - Dati binari
     * @param {string} mimeType - Tipo MIME (es. "image/jpeg", "image/png")
     * @returns {string} Data URL
     */
    window.arrayBufferToDataURL = function(arrayBuffer, mimeType) {
        try {
            var uint8Array = new Uint8Array(arrayBuffer);
            var binaryString = '';
            for (var i = 0; i < uint8Array.length; i++) {
                binaryString += String.fromCharCode(uint8Array[i]);
            }
            var base64String = btoa(binaryString);
            return 'data:' + (mimeType || 'image/jpeg') + ';base64,' + base64String;
        } catch (error) {
            console.error('Errore conversione ArrayBuffer a data URL:', error);
            throw new Error('Impossibile convertire ArrayBuffer in data URL');
        }
    };
    
})();

