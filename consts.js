const TAGS=['AI / Machine Learning','Data Science / Analytics','Computer Science / Software','Cybersecurity','Electrical / Electronics / Communication','Robotics / Mechatronics / Automation','Mathematics / Physics / Chemistry','Mechanical / Automotive / Aerospace','Materials / Process Engineering','Energy / Environment / Sustainability','Civil / Construction / Architecture','Biomedical / Biotech / Life Sciences','Medicine / Health / Public Health','Agriculture / Food / Forestry','Business / Management','Economics / Finance','Social Sciences / Policy / Law','Psychology / Education','Arts / Design / Media / Humanities','Other'];
const T=n=>TAGS[n];
const FIELDS={
 aids:{n:'AI & Data Science',fit:[0,1,2,3],rel:[4,5,6,14,15,11],kw:['computer science','informatics','data science','artificial intelligence','information technology','software engineering','engineering']},
 cse:{n:'Computer Science / IT',fit:[0,1,2,3],rel:[4,5,6,14,15],kw:['computer science','informatics','data science','information technology','software engineering','computer engineering','engineering']},
 ece:{n:'Electronics & Communication',fit:[4,5],rel:[0,1,2,3,6,9],kw:['electrical engineering','electronics','computer engineering','engineering']},
 eee:{n:'Electrical & Electronics',fit:[4,9,5],rel:[0,1,2,6,8],kw:['electrical engineering','electronics','engineering']},
 mech:{n:'Mechanical / Automobile',fit:[7,5,8],rel:[9,10,4,14],kw:['mechanical engineering','engineering']},
 civil:{n:'Civil',fit:[10,9],rel:[7,8,13],kw:['engineering','architecture']},
 bme:{n:'Biomedical Engineering',fit:[11,12],rel:[4,0,1,5,8],kw:['engineering']},
 bio:{n:'Biotechnology',fit:[11,13],rel:[12,8,1],kw:['biology','natural sciences']},
 chem:{n:'Chemical',fit:[8,9],rel:[11,6,7,13],kw:['chemistry','natural sciences','engineering']},
 sci:{n:'Maths / Physics / Statistics',fit:[6,1],rel:[0,2,15,9,8],kw:['mathematics','statistics','physics','natural sciences']},
 com:{n:'Commerce / BBA',fit:[14,15],rel:[1,16],kw:['business','management','economics']},
 eco:{n:'Economics',fit:[15,14],rel:[1,16],kw:['economics','business','management']},
 arts:{n:'Arts / Humanities',fit:[18,16,17],rel:[14],kw:['linguistics','social sciences','psychology']}
};
const LV=['None','A1','A2','B1','B2','C1','C2'];
const COUNTRIES={
 IN:{n:'India',eng:1,aps:1},PK:{n:'Pakistan',eng:1},BD:{n:'Bangladesh'},NP:{n:'Nepal'},LK:{n:'Sri Lanka'},CN:{n:'China',aps:1},VN:{n:'Vietnam',aps:1},
 IR:{n:'Iran'},NG:{n:'Nigeria',eng:1},GH:{n:'Ghana',eng:1},KE:{n:'Kenya',eng:1},EG:{n:'Egypt'},TR:{n:'Turkey',ehea:1,lisbon:1},ID:{n:'Indonesia'},
 PH:{n:'Philippines',eng:1},MY:{n:'Malaysia'},BR:{n:'Brazil'},MX:{n:'Mexico'},CO:{n:'Colombia'},US:{n:'United States',eng:1,native:1},
 CA:{n:'Canada',eng:1,native:1,lisbon:1},GB:{n:'United Kingdom',eng:1,native:1,ehea:1,lisbon:1},IE:{n:'Ireland',eng:1,native:1,eu:1,ehea:1,lisbon:1},
 AU:{n:'Australia',eng:1,native:1,lisbon:1},NZ:{n:'New Zealand',eng:1,native:1,lisbon:1},DE:{n:'Germany',eu:1,ehea:1,lisbon:1},
 EU:{n:'Another EU/EEA country',eu:1,ehea:1,lisbon:1},EUR:{n:'Other European country (non-EU)',ehea:1,lisbon:1},OT:{n:'Another country'}};

function greNeeded(cd,g){
 if(!cd||cd==='all')return true;const CO=COUNTRIES[P.country];if(!CO)return null;
 if(cd.startsWith('c:'))return cd.slice(2).split(',').includes(P.country);
 if(cd==='non_eu')return!CO.eu;if(cd==='non_ehea')return!CO.ehea;if(cd==='non_lisbon')return!CO.lisbon;
 if(cd==='non_lisbon_grade15')return!CO.lisbon&&(g==null||g>1.5);return true;
}
function greWho(cd){
 if(!cd||cd==='all')return'for all applicants';
 if(cd.startsWith('c:'))return'for degrees from '+cd.slice(2).split(',').map(c=>(COUNTRIES[c]||{n:c}).n).join(', ');
 return{non_eu:'for degrees from outside the EU/EEA',non_ehea:'for degrees from outside the European Higher Education Area',non_lisbon:'for degrees from countries outside the Lisbon Recognition Convention',non_lisbon_grade15:'for degrees from outside the Lisbon Convention with a grade worse than 1.5'}[cd]||'for some applicants';
}
const TODAY=()=>{const t=window.__TODAY?new Date(window.__TODAY+'T12:00:00'):new Date();return new Date(t.getFullYear(),t.getMonth(),t.getDate())};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MOI_REFUSED=['Technische Universität Ilmenau','Brandenburg University of Technology'];

function dlState(x){
 const want=(P.intake==='a'?['s','w']:[P.intake]).filter(k=>k==='s'?x.s:x.w);
 const today=TODAY();let open=null,closed=[],unk=0;
 for(const k of want){
  const c=((KNOWN[x.id]||{}).dls||x.dls||[]).filter(d=>d[0]===k);const e=c.find(d=>d[1]==='non-EU')||c.find(d=>d[1]==='all');
  if(!e){unk++;continue}
  const y=k==='s'?(e[3]>=4?2026:2027):(e[3]>=10?2026:2027);const dt=new Date(y,e[3]-1,e[2]);
  const lab=`${k==='s'?'Summer 2027':'Winter 2027/28'} deadline ${e[2]} ${MON[e[3]-1]} ${y}`;
  if(dt>=today){const days=Math.round((dt-today)/864e5);if(!open||dt<open.dt)open={dt,lab,days}}else closed.push(lab);
 }
 if(open)return['ok',`${open.lab}: open, ${open.days} day${open.days===1?'':'s'} left`];
 if(closed.length&&!unk)return['closed',`${closed.join(' and ')} has passed`];
 return['act',x.dlh&&want.includes('s')?`Deadline not in the listing; an official page mentions ${x.dlh[0]} ${MON[x.dlh[1]-1]}: verify`:'Deadline not in the listing: check the course website'];
}

