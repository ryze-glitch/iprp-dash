export const N='Gabriel Martinelli',I='ID_DISCORD',O='https://gerarchia-richieste.ryze63131.workers.dev/';
const T=c=>({type:10,content:c}),B=(label,disabled)=>({type:2,style:5,label,url:O,...(disabled?{disabled}:{})});
const f=(k,t,s,campi,desc)=>({nome:'',files:[`m-${t}-${s}.png`,`mm-${k}.png`],c:[{type:17,components:[
 {type:12,items:[{media:{url:`attachment://m-${t}-${s}.png`},description:desc}]},
 {type:9,components:[T(`-# Richiedente\n**${N}**  <@${I}>\n`+campi.map(([a,v])=>`-# ${a}\n${v}`).join('\n'))],accessory:{type:11,media:{url:`attachment://mm-${k}.png`},description:desc}},
 {type:14,divider:true,spacing:1},
 {type:1,components:s==='attesa'?[B('Approva'),B('Respingi')]:[B(`${s==='approvata'?'Approvata':'Respinta'} da ${N}`,true)]},
 T(`-# 26/12/2026, 17:29\u2003ID ${I}\u2003by Ryze`)]}]});
export const D={
 q:f('q','qualifica','attesa',[['Qualifica','Assistente  →  **Assistente Capo**']],'Aggiornamento qualifica, in attesa'),
 i:f('i','inserimento','approvata',[['Qualifica','**Vice Sovrintendente**'],['Giorno libero','**Lunedì**']],'Inserimento in gerarchia, approvata'),
 g:f('g','giorno','respinta',[['Giorno libero','Domenica  →  **Martedì**']],'Modifica giorno libero, respinta')};
