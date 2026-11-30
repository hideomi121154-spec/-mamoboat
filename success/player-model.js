/* Player profile v1: independent of DOM and career state. */
(function(root){
"use strict";
function createId(){return root.crypto&&typeof root.crypto.randomUUID==="function"?root.crypto.randomUUID():"local-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)}
function normalize(value){const p=value&&typeof value==="object"?value:{};const name=typeof p.name==="string"?Array.from(p.name.trim()).slice(0,24).join(""):"";return {schemaVersion:1,id:typeof p.id==="string"&&p.id?p.id:createId(),name:name||"天海 蓮",gender:["male","female","other"].includes(p.gender)?p.gender:"male",heightCm:Number.isFinite(p.heightCm)?p.heightCm:165,weightKg:Number.isFinite(p.weightKg)?p.weightKg:52,hometown:typeof p.hometown==="string"?p.hometown:"",branch:typeof p.branch==="string"?p.branch:"",appearance:p.appearance&&typeof p.appearance==="object"?p.appearance:{},personality:typeof p.personality==="string"?p.personality:"",aptitude:p.aptitude&&typeof p.aptitude==="object"?p.aptitude:{},patches:Array.isArray(p.patches)?p.patches:[]}}
root.MamoPlayer=Object.freeze({normalize});
})(globalThis);