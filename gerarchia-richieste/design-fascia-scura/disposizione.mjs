export const N='GABRIEL MARTINELLI',I='ID_DISCORD',O='https://gerarchia-richieste.ryze63131.workers.dev/';
const T=c=>({type:10,content:c}),L=()=>({type:14,divider:true,spacing:1});
const B=(label,e,disabled)=>({type:2,style:5,label,emoji:{name:e},url:O,...(disabled?{disabled}:{})});
const f=(t,s,campi,mini,desc)=>({nome:'',files:[`fascia-${t}-${s}.png`,mini],c:[{type:17,components:[
 {type:12,items:[{media:{url:`attachment://fascia-${t}-${s}.png`},description:desc}]},
 {type:9,components:[T(`-# Richiedente\n**${N}** │ <@${I}>\n`+campi.map(([k,v])=>`-# ${k}\n${v}`).join('\n'))],accessory:{type:11,media:{url:`attachment://${mini}`},description:desc}},
 L(),
 {type:1,components:s==='attesa'?[B('Approva','✅'),B('Respingi','❌')]:[B(`│ ${s==='approvata'?'Approvata':'Respinta'} da: ${N}`,s==='approvata'?'✅':'❌',true)]},
 T(`-# Data Richiesta: 26/12/2026 - 17:29  │  ID Discord: ${I}  │  by Ryze`)]}]});
export const D={
 q:f('qualifica','attesa',[['Qualifica','Assistente  ➜  **Assistente Capo**']],'mini-q.png','Aggiornamento qualifica, in attesa'),
 i:f('inserimento','approvata',[['Qualifica ricoperta','**Vice Sovrintendente**'],['Giorno libero','**Lunedì**']],'mini-i.png','Inserimento in gerarchia, approvata'),
 g:f('giorno','respinta',[['Giorno libero','Domenica  ➜  **Martedì**']],'mini-g.png','Modifica giorno libero, respinta')};
