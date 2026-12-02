mod bvh;
mod predicates;
mod representatives;
mod lazy_csp;
mod compact_relation;
mod atom_compact;
mod factored_relation;
mod shells;
use representatives::{Search, LIMITS};
use std::sync::atomic::{AtomicU32,Ordering};
static STAGE:AtomicU32=AtomicU32::new(0);
static COORDINATED_PILOT:AtomicU32=AtomicU32::new(0);
static PILOT_PROGRESS:[AtomicU32;10]=[const{AtomicU32::new(0)};10];
#[unsafe(no_mangle)]pub extern "C" fn realizer_stage()->u32{STAGE.load(Ordering::Relaxed)}
#[unsafe(no_mangle)]pub extern "C" fn realizer_set_coordinated_pilot(enabled:u32){COORDINATED_PILOT.store((enabled==1) as u32,Ordering::Relaxed);}
#[unsafe(no_mangle)]pub extern "C" fn realizer_pilot_progress(index:u32)->u32{PILOT_PROGRESS.get(index as usize).map(|x|x.load(Ordering::Relaxed)).unwrap_or(0)}
struct SearchStage;
impl Drop for SearchStage{fn drop(&mut self){STAGE.store(0,Ordering::Relaxed);}}
use bvh::{bounds,Bvh};
use predicates::*;
use num::{BigInt,BigRational,ToPrimitive,Zero};
use std::collections::{HashMap,HashSet,BTreeSet};
use std::sync::Mutex;
type R=BigRational;
type RP=[R;3];
type F=[usize;3];
mod topology {
    include!("topology.rs");
    pub fn json(v:&[[f64;3]],f:&[[usize;3]])->String {
        let v:Vec<_>=v.iter().flatten().copied().collect();let f:Vec<_>=f.iter().flatten().map(|i|*i as u32).collect();census(&v,&f)
    }
}
#[cfg(target_arch="wasm32")]
#[link(wasm_import_module="env")]
unsafe extern "C" {fn clock_ms()->f64;}
fn now()->f64 {
 #[cfg(target_arch="wasm32")] {unsafe{clock_ms()}}
 #[cfg(not(target_arch="wasm32"))] {std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs_f64()*1000.0}
}
fn rsub(a:&RP,b:&RP)->RP{std::array::from_fn(|k|&a[k]-&b[k])}
fn rcross(a:&RP,b:&RP)->RP{[&a[1]*&b[2]-&a[2]*&b[1],&a[2]*&b[0]-&a[0]*&b[2],&a[0]*&b[1]-&a[1]*&b[0]]}
fn dist(a:&RP,b:&RP)->R{(0..3).map(|k|{let d=&a[k]-&b[k];&d*&d}).sum()}
fn dyadic(x:f64)->R {R::from_float(x).expect("finite input")}
fn raw_integer(x:f64)->(BigInt,i32){let bits=x.to_bits();let e=((bits>>52)&2047) as i32;let mut n=BigInt::from((bits&((1<<52)-1))|if e>0 {1<<52}else{0});if bits>>63!=0{n=-n;} (n,if e>0{e-1023-52}else{-1074})}
fn integer_scale(q:&[[f64;3]])->i32{q.iter().flatten().filter(|x|**x!=0.0).map(|x|{let e=((x.to_bits()>>52)&2047)as i32;if e>0{e-1023-52}else{-1074}}).min().unwrap_or(0).min(0)}
fn integer_value(x:f64,scale:i32)->BigInt{if x==0.0{BigInt::zero()}else{let(n,e)=raw_integer(x);n<<((e-scale)as usize)}}
fn integers_at_scale(q:&[[f64;3]],scale:i32)->Vec<P>{q.iter().map(|p|p.map(|x|integer_value(x,scale))).collect()}
fn integers(q:&[[f64;3]])->Vec<P>{let scale=integer_scale(q);integers_at_scale(q,scale)}
fn canonical(x:f64)->u64{if x==0.0{0}else{x.to_bits()}}
fn edges(t:F)->[(usize,usize);3]{std::array::from_fn(|k|{let a=t[k];let b=t[(k+1)%3];(a.min(b),a.max(b))})}
fn euler(c:&str)->&str{let k=c.find("\"euler\":").unwrap()+8;&c[k..c[k..].find(']').unwrap()+k+1]}
#[derive(Clone)]struct State {
 p:Vec<RP>,base_q:Vec<[f64;3]>,q:Vec<[f64;3]>,ip:Vec<P>,ip_scale:i32,original:Vec<F>,faces:Vec<Option<F>>,
 parent:Vec<usize>,groups:Vec<Vec<usize>>,stars:Vec<Vec<usize>>,identity:Vec<bool>,
 normals:HashMap<usize,RP>,bvh:Bvh,changed:BTreeSet<usize>,affected:BTreeSet<usize>,
 accepted:Vec<(usize,usize)>,rejected:usize,tol2:R,local_pairs:usize,
 representatives:Vec<(usize,[f64;3])>,
}
impl State {
 fn root(&self,mut i:usize)->usize{while self.parent[i]!=i{i=self.parent[i];}i}
 fn good(&mut self,fi:usize,t:F)->bool{
  let n=normal(&t,&self.ip);if !nonzero(&n){return false;}if t==self.original[fi]&&t.iter().all(|i|self.identity[*i]){return true;}
  if self.representatives.is_empty(){let source=self.original[fi].map(|i|self.q[i].map(|x|I(next(x,false),next(x,true))));
  let target=t.map(|i|self.q[i].map(I::point));
  let sn=icross(&isub(&source[1],&source[0]),&isub(&source[2],&source[0]));let tn=icross(&isub(&target[1],&target[0]),&isub(&target[2],&target[0]));
  let sign=idot(&sn,&tn);if sign.0>0.0{return true;}if sign.1<0.0{return false;}}
  let original=&self.original;let p=&self.p;
  let s=self.normals.entry(fi).or_insert_with(||{let t=original[fi];rcross(&rsub(&p[t[1]],&p[t[0]]),&rsub(&p[t[2]],&p[t[0]]))});
  let d:R=(0..3).map(|k|&s[k]*R::from_integer(n[k].clone())).sum();d>R::zero()
 }
 fn link(&self,a:usize,b:usize)->Option<Vec<usize>>{
  let sa=&self.stars[a];let sb=&self.stars[b];let inc:Vec<_>=sa.iter().copied().filter(|fi|self.faces[*fi].unwrap().contains(&b)).collect();if inc.len()!=2{return None;}
  let na:HashSet<_>=sa.iter().flat_map(|fi|self.faces[*fi].unwrap()).filter(|i|*i!=a).collect();let nb:HashSet<_>=sb.iter().flat_map(|fi|self.faces[*fi].unwrap()).filter(|i|*i!=b).collect();
  let common:Vec<_>=na.intersection(&nb).copied().collect();let opposite:Vec<_>=inc.iter().map(|fi|*self.faces[*fi].unwrap().iter().find(|i|**i!=a&&**i!=b).unwrap()).collect();if common.len()!=2||common.iter().any(|i|!opposite.contains(i)){return None;}
  let le=|star:&Vec<usize>,v|->HashSet<(usize,usize)>{star.iter().map(|fi|{let t=self.faces[*fi].unwrap();let rest:Vec<_>=t.into_iter().filter(|i|*i!=v).collect();(rest[0].min(rest[1]),rest[0].max(rest[1]))}).collect()};
  if le(sa,a).intersection(&le(sb,b)).next().is_some(){None}else{Some(inc)}
 }
 fn budget(&self,a:usize,b:usize,source_check:bool)->bool{let target=self.q[a].map(dyadic);self.groups[a].iter().chain(&self.groups[b]).all(|i|dist(&self.p[*i],&target)<=self.tol2&&(!source_check||dist(&self.p[*i],&self.p[a])<=self.tol2))}
 fn star(&self,a:usize,b:usize)->Vec<usize>{let mut seen=HashSet::new();self.stars[a].iter().chain(&self.stars[b]).copied().filter(|i|seen.insert(*i)).collect()}
 fn commit(&mut self,a:usize,b:usize,inc:&[usize],star:&[usize]){
  for fi in star{let old=self.faces[*fi].unwrap();for i in old{self.stars[i].retain(|x|x!=fi);}let t=if inc.contains(fi){None}else{Some(old.map(|i|if i==b{a}else{i}))};self.faces[*fi]=t;self.changed.insert(*fi);if let Some(t)=t{for i in t{self.stars[i].push(*fi);}}}
  self.parent[b]=a;let g=std::mem::take(&mut self.groups[b]);self.groups[a].extend(g);self.accepted.push((a,b));
 }
 fn local_check(&mut self,ids:&BTreeSet<usize>)->Result<(),String>{
  let mut seen=HashSet::new();let mut near=Vec::new();for fi in ids{let Some(t)=self.faces[*fi]else{continue;};if !self.good(*fi,t){return Err(format!("invalid local face {fi}"));}self.bvh.query(&bounds(&t,&self.q),&mut near);for fj in &near{if fi==fj{continue;}let Some(u)=self.faces[*fj]else{continue;};if !seen.insert(((*fi).min(*fj),(*fi).max(*fj))){continue;}self.local_pairs+=1;if forbidden(&t,&u,&self.ip){return Err(format!("local forbidden pair {fi},{fj}"));}}}Ok(())
 }
 fn attempt(&mut self,a:usize,b:usize)->bool{
  let a=self.root(a);let b=self.root(b);if a==b{return false;}let Some(inc)=self.link(a,b)else{self.rejected+=1;return false;};if !self.budget(a,b,true){self.rejected+=1;return false;}
  let star=self.star(a,b);let mut proposal=HashMap::new();for fi in &star{if inc.contains(fi){continue;}let t=self.faces[*fi].unwrap().map(|i|if i==b{a}else{i});if !self.good(*fi,t){self.rejected+=1;return false;}proposal.insert(*fi,t);}
  let mut near=Vec::new();for fi in &star{let Some(t)=proposal.get(fi).copied()else{continue;};self.bvh.query(&bounds(&t,&self.q),&mut near);for fj in &near{if fi==fj||inc.contains(fj){continue;}let Some(u)=proposal.get(fj).copied().or(self.faces[*fj])else{continue;};if !self.good(*fj,u){continue;}self.local_pairs+=1;if forbidden(&t,&u,&self.ip){self.rejected+=1;return false;}}}
  self.commit(a,b,&inc,&star);true
 }
}
fn phase(rows:&mut Vec<(&'static str,f64)>,key:&'static str,start:f64){rows.push((key,now()-start));}
const IDENTITY:[f64;16]=[1.,0.,0.,0.,0.,1.,0.,0.,0.,0.,1.,0.,0.,0.,0.,1.];
static MATRIX:Mutex<[f64;16]>=Mutex::new(IDENTITY);
#[unsafe(no_mangle)]pub extern "C" fn realizer_matrix()->*mut f64 {MATRIX.lock().unwrap().as_mut_ptr()}
pub fn realize(input:&str)->Result<String,String>{realize_with_matrix(input,&IDENTITY)}
pub fn realize_with_matrix(input:&str,matrix:&[f64;16])->Result<String,String>{realize_with_mode(input,matrix,false)}
struct GlobalValidation {
 bound:f64,vertices:Vec<[f64;3]>,final_faces:Vec<[usize;3]>,census:String,
 pairs:usize,adjacent:usize,filtered:usize,exact:usize,shells:String,all_positive:bool,
}
// Shared, unchanged publication validator. The opt-in lazy oracle invokes this
// complete path, and the default export still invokes exactly the same path.
fn validate_global(state:&State,initial:&str,projection_bound:f64,timings:&mut Vec<(&'static str,f64)>)->Result<GlobalValidation,String>{
 let nv=state.p.len();let nf=state.original.len();
 let start=now();let mut bound=projection_bound;let mut max_squared=R::zero();for a in 0..nv{if state.parent[a]!=a||state.groups[a].len()>1||state.representatives.iter().any(|(i,_)|*i==a){let target=state.q[state.root(a)].map(dyadic);let d=dist(&state.p[a],&target);if &d*R::from_integer(BigInt::from(4))>state.tol2{return Err("source group diameter".into());}if d>max_squared{max_squared=d;}}}
 let max_sq_f=max_squared.to_f64().ok_or("bound range")?;bound=bound.max(next(next(max_sq_f,true).sqrt(),true));if bound>1e-4{return Err("export error".into());}phase(timings,"errorCertification",start);
 let start=now();let mut used=vec![false;nv];for t in state.faces.iter().flatten(){for i in t{used[*i]=true;}}let mut map=vec![usize::MAX;nv];let mut vertices=Vec::new();for i in 0..nv{if used[i]{map[i]=vertices.len();vertices.push(state.q[i]);}}let final_faces:Vec<_>=state.faces.iter().flatten().map(|t|t.map(|i|map[i])).collect();
 let covered:HashSet<_>=final_faces.iter().flat_map(|t|edges(*t)).collect();for fi in 0..nf{if state.faces[fi].is_none(){let mut ids:Vec<_>=state.original[fi].map(|i|map[state.root(i)]).to_vec();ids.sort();ids.dedup();if ids.iter().any(|i|*i==usize::MAX)||(ids.len()==2&&!covered.contains(&(ids[0],ids[1])))||ids.len()>2{return Err("collapsed source coverage".into());}}}
 let census=topology::json(&vertices,&final_faces);for key in ["boundary","overuse","windingDefects","duplicateTriangles","oppositeDuplicates","badVertexLinks"]{if !census.contains(&format!("\"{key}\":0,")){return Err(format!("topology {key}"));}}if euler(initial)!=euler(&census){return Err("component Euler invariants".into());}phase(timings,"outputAndFinalTopology",start);
 let start=now();let final_ip=integers(&vertices);let mut final_normals=Vec::with_capacity(final_faces.len());for t in &final_faces{let n=normal(t,&final_ip);if !nonzero(&n){return Err("final zero area".into());}final_normals.push(n);}let boxes=final_faces.iter().map(|t|bounds(t,&vertices)).collect();phase(timings,"globalBoxesAndZeroArea",start);
 let start=now();let global=Bvh::new(boxes);phase(timings,"globalBvhBuild",start);
 let start=now();let(mut pairs,mut adjacent,mut filtered,mut exact)=(0usize,0usize,0usize,0usize);let mut narrow_ms=0.;
 global.pairs(|batch|->Result<(),String>{let narrow_start=now();for &(fi,fj) in batch{pairs+=1;let a=&final_faces[fi];let b=&final_faces[fj];if a.iter().any(|i|b.contains(i)){adjacent+=1;}if separation(a,b,&vertices){filtered+=1;}else{exact+=1;if forbidden_cached(a,b,&final_ip,&final_normals[fi],&final_normals[fj]){return Err(format!("global forbidden pair {fi},{fj}"));}}}narrow_ms+=now()-narrow_start;Ok(())})?;let query_ms=(now()-start-narrow_ms).max(0.0);
 phase(timings,"globalEmbeddingValidation",start);timings.push(("globalCandidateTraversal",query_ms));timings.push(("globalNarrowPhase",narrow_ms));let start=now();let lineage:Vec<_>=state.faces.iter().enumerate().filter_map(|(i,f)|f.map(|_|i)).collect();let(shells,all_positive)=shells::certify(&state.p,&state.original,&state.bvh,&vertices,&final_faces,&global,&lineage,timings)?;phase(timings,"shellContract",start);
 Ok(GlobalValidation{bound,vertices,final_faces,census,pairs,adjacent,filtered,exact,shells,all_positive})
}
fn realize_with_mode(input:&str,matrix:&[f64;16],coordinated_pilot:bool)->Result<String,String>{
 let total=now();let mut timings=Vec::new();let start=now();let mut words=input.split_whitespace();if words.next()!=Some("HYPER-RATIONAL-001"){return Err("carrier magic".into());}
 let nv:usize=words.next().ok_or("nv")?.parse().map_err(|_|"nv")?;let nf:usize=words.next().ok_or("nf")?.parse().map_err(|_|"nf")?;
 if nv==0||nf==0||nv>200000||nf>400000{return Err("input count limits".into());}
 let mut p:Vec<RP>=Vec::with_capacity(nv);for _ in 0..nv{let mut point=Vec::new();for _ in 0..3{let s=words.next().ok_or("coordinate")?;let(n,d)=s.split_once('/').ok_or("rational")?;let n:BigInt=n.parse().map_err(|_|"numerator")?;let d:BigInt=d.parse().map_err(|_|"denominator")?;if d<=BigInt::zero(){return Err("positive denominator required".into());}point.push(R::new_raw(n,d));}p.push(point.try_into().unwrap());}
 let mut original=Vec::with_capacity(nf);for _ in 0..nf{let mut t=[0usize;3];for i in &mut t{*i=words.next().ok_or("index")?.parse().map_err(|_|"index")?;if *i>=nv{return Err("index range".into());}}original.push(t);}if words.next().is_some(){return Err("trailing data".into());}phase(&mut timings,"inputDecode",start);
 let start=now();
 if !matrix.iter().all(|x|x.is_finite())||matrix[3]!=0.||matrix[7]!=0.||matrix[11]!=0.||matrix[15]!=1.{return Err("unsupported affine matrix".into());}
 let m:Vec<R>=matrix.iter().map(|x|dyadic(*x)).collect();
 let determinant=&m[0]*(&m[5]*&m[10]-&m[9]*&m[6])-&m[4]*(&m[1]*&m[10]-&m[9]*&m[2])+&m[8]*(&m[1]*&m[6]-&m[5]*&m[2]);
 if determinant<=R::zero(){return Err("unsupported nonpositive transform".into());}
 if *matrix!=IDENTITY{for point in &mut p{let transformed:RP=std::array::from_fn(|r|&m[12+r]+(0..3).map(|k|&m[k*4+r]*&point[k]).sum::<R>());*point=transformed;}}
 phase(&mut timings,"poseTransform",start);

 let start=now();let mut q=Vec::with_capacity(nv);let mut identity=Vec::with_capacity(nv);let mut collision:HashMap<[u64;3],Vec<usize>>=HashMap::new();let mut projection_bound=0.0f64;
 for (i,v) in p.iter().enumerate(){let mut point=[0.;3];let mut same=true;for k in 0..3{let x=v[k].to_f64().ok_or("projection range")?;if !x.is_finite(){return Err("nonfinite projection".into());}point[k]=x;same&=v[k]==dyadic(x);projection_bound=projection_bound.max((next(x,true)-x).abs().max((x-next(x,false)).abs()));}q.push(point);identity.push(same);collision.entry(point.map(canonical)).or_default().push(i);}
 // Conservative L1 >= Euclidean nearest-round error, no full rational distance arena.
 projection_bound=next(3.0*projection_bound,true);if !projection_bound.is_finite()||projection_bound>5e-5{return Err("projection error budget".into());}
 let mut collisions:Vec<_>=collision.into_values().filter(|x|x.len()>1).collect();collisions.sort_by_key(|v|v[0]);phase(&mut timings,"projectionAndCollision",start);
 let start=now();let ip_scale=integer_scale(&q);let ip=integers_at_scale(&q,ip_scale);let faces=original.iter().copied().map(Some).collect();let mut stars=vec![Vec::new();nv];for (fi,t) in original.iter().enumerate(){for i in t{stars[*i].push(fi);}}
 let initial=topology::json(&q,&original);phase(&mut timings,"topologyStructuresAndInitialCensus",start);
 let start=now();let boxes=original.iter().map(|t|{let mut b=bounds(t,&q);for k in 0..3{b.lo[k]=next(b.lo[k]-next(2e-4,true),false);b.hi[k]=next(b.hi[k]+next(2e-4,true),true);}b}).collect();let bvh=Bvh::new(boxes);phase(&mut timings,"localBvh",start);
 let mut state=State{p,base_q:q.clone(),q,ip,ip_scale,original,faces,parent:(0..nv).collect(),groups:(0..nv).map(|i|vec![i]).collect(),stars,identity,normals:HashMap::new(),bvh,changed:BTreeSet::new(),affected:BTreeSet::new(),accepted:Vec::new(),rejected:0,tol2:R::new(BigInt::from(1),BigInt::from(100000000)),local_pairs:0,representatives:Vec::new()};
 let start=now();let mut seeds=BTreeSet::new();for ids in &collisions{seeds.extend(ids);}let mut zero=0;let mut reversed=0;let mut duplicate=0;let mut face_keys=HashSet::new();for fi in 0..nf{let t=state.original[fi];let n=normal(&t,&state.ip);let mut bad=false;if !nonzero(&n){zero+=1;bad=true;}else if !state.good(fi,t){reversed+=1;bad=true;}let mut key=t.map(|i|state.q[i].map(canonical));key.sort();if !face_keys.insert(key){duplicate+=1;bad=true;}if bad{seeds.extend(t);}}
 for i in &seeds{state.affected.extend(state.stars[*i].iter());}phase(&mut timings,"defectCensus",start);
 let start=now();let mut search=None;
 if coordinated_pilot {
  for counter in &PILOT_PROGRESS {counter.store(0,Ordering::Relaxed);}
  STAGE.store(1,Ordering::Relaxed);let _=now();let stage=SearchStage;let search_start=now();
  let mut csp_stats=lazy_csp::Stats::default();
  STAGE.store(2,Ordering::Relaxed);let _=now();
  state=lazy_csp::run(state,|s|{
    let mut oracle_timings=Vec::new();
    match validate_global(s,&initial,projection_bound,&mut oracle_timings){
     Ok(_)=>Ok(None),
     Err(reason)=>{
      if let Some(pair)=reason.strip_prefix("global forbidden pair "){
       let (a,b)=pair.split_once(',').ok_or("UNSUPPORTED_LAZY_CONSTRAINT:pair-format")?;
       let a:usize=a.parse().map_err(|_|"UNSUPPORTED_LAZY_CONSTRAINT:pair-id")?;
       let b:usize=b.parse().map_err(|_|"UNSUPPORTED_LAZY_CONSTRAINT:pair-id")?;
       if a>=s.original.len()||b>=s.original.len(){return Err("UNSUPPORTED_LAZY_CONSTRAINT:pair-range".into());}
       Ok(Some(representatives::conflict_from_faces(s,vec![a,b])))
      }else{Err(format!("UNSUPPORTED_LAZY_CONSTRAINT:{reason}"))}
     }
    }
  },&mut csp_stats).map_err(|e|format!("{e};{}",csp_stats.json()))?;
  drop(stage);phase(&mut timings,"coordinatedRepresentativeSearch",search_start);
  search=Some(Search::pilot(csp_stats.json()));
 }else{
  for ids in &collisions{loop{let a=state.root(ids[0]);let mut pending=false;let mut done=false;for id in &ids[1..]{let b=state.root(*id);if a==b{continue;}pending=true;if let Some(inc)=state.link(a,b){if state.budget(a,b,false){let star=state.star(a,b);state.commit(a,b,&inc,&star);done=true;break;}}}if !pending{break;}if !done{return Err("collision link/budget transaction".into());}}}
  state.local_check(&state.changed.clone())?;
  loop{let active:BTreeSet<_>=state.affected.union(&state.changed).copied().collect();let mut candidates=HashMap::new();for fi in active{let Some(t)=state.faces[fi]else{continue;};if state.good(fi,t){continue;}for v in t{for sj in &state.stars[v]{let t=state.faces[*sj].unwrap();for (a,b) in edges(t){let length:f64=(0..3).map(|k|(state.q[a][k]-state.q[b][k]).powi(2)).sum();if length<=4e-8{candidates.entry((a,b)).or_insert(length);}}}}}
  let mut candidates:Vec<_>=candidates.into_iter().collect();candidates.sort_by(|(a,x),(b,y)|x.total_cmp(y).then(a.cmp(b)));let mut done=false;for ((a,b),_) in candidates{if state.attempt(a,b)||state.attempt(b,a){done=true;break;}}if !done{break;}}
  let affected=state.affected.union(&state.changed).copied().collect();
  if let Err(e)=state.local_check(&affected){
   if !e.starts_with("local forbidden pair ")&&!e.starts_with("invalid local face "){return Err(e);}
   if !state.accepted.is_empty(){return Err(e);}
   STAGE.store(2,Ordering::Relaxed);let stage=SearchStage;let search_start=now();let mut stats=Search::default();
   state=state.extend(&mut stats,LIMITS)?;drop(stage);phase(&mut timings,"representativeSearch",search_start);search=Some(stats);
  }
 }
 phase(&mut timings,"contractionTransactions",start);
 if coordinated_pilot{STAGE.store(3,Ordering::Relaxed);let _=now();}
 let validated=validate_global(&state,&initial,projection_bound,&mut timings)?;timings.push(("total",now()-total));
 let GlobalValidation{bound,vertices,final_faces,census,pairs,adjacent,filtered,exact,shells,all_positive}=validated;
 let mut out=format!("{{\"validator\":\"finite-dyadic-global-v1\",\"componentVolumesPositive\":{all_positive},\"shells\":{shells},\"zeroArea\":0,\"forbiddenIntersections\":0,\"runtimeStrong\":true,\"errorBoundMM\":{bound},\"zeroAreaInput\":{zero},\"reversedInput\":{reversed},\"duplicateInput\":{duplicate},\"rejectedAttempts\":{},\"localPairs\":{},\"globalPairs\":{pairs},\"adjacentPairs\":{adjacent},\"intervalSeparated\":{filtered},\"exactFallbacks\":{exact},\"census\":{census},\"accepted\":{:?},\"phases\":{{",state.rejected,state.local_pairs,state.accepted.iter().map(|(a,b)|[*a,*b]).collect::<Vec<_>>());
 for (i,(key,value)) in timings.iter().enumerate(){if i>0{out.push(',');}out.push_str(&format!("\"{key}\":{value}"));}out.push('}');if let Some(stats)=search{let choices=state.representatives.iter().map(|(i,p)|format!("{{\"vertex\":{i},\"bits\":[\"{:016x}\",\"{:016x}\",\"{:016x}\"]}}",p[0].to_bits(),p[1].to_bits(),p[2].to_bits())).collect::<Vec<_>>().join(",");out.push_str(&format!(",\"representativeSearch\":{},\"representativeChoices\":[{choices}]",stats.json()));}out.push_str(",\"mesh\":{\"vertices\":[");for (i,p) in vertices.iter().enumerate(){if i>0{out.push(',');}out.push_str(&format!("[{},{},{}]",p[0],p[1],p[2]));}out.push_str("],\"faces\":[");for (i,t) in final_faces.iter().enumerate(){if i>0{out.push(',');}out.push_str(&format!("[{},{},{}]",t[0],t[1],t[2]));}out.push_str("]}}");Ok(out)
}

static INPUT:Mutex<Vec<u8>>=Mutex::new(Vec::new());static OUTPUT:Mutex<Vec<u8>>=Mutex::new(Vec::new());
#[unsafe(no_mangle)]pub extern "C" fn realizer_input(n:usize)->*mut u8{let mut b=INPUT.lock().unwrap();b.clear();b.resize(n,0);b.as_mut_ptr()}
#[unsafe(no_mangle)]pub extern "C" fn realizer_run()->*const u8{let coordinated=COORDINATED_PILOT.swap(0,Ordering::Relaxed)==1;let b=INPUT.lock().unwrap();let r=std::str::from_utf8(&b).map_err(|_|"input UTF8".to_string()).and_then(|s|realize_with_mode(s,&MATRIX.lock().unwrap(),coordinated));let s=r.unwrap_or_else(|e|format!("{{\"error\":\"FINITE_REALIZATION_UNSUPPORTED\",\"reason\":\"{}\"}}",e.replace('\\',"\\\\").replace('"',"\\\"").replace('\n',"\\n")));let mut o=OUTPUT.lock().unwrap();*o=s.into_bytes();o.as_ptr()}
#[unsafe(no_mangle)]pub extern "C" fn realizer_len()->usize{OUTPUT.lock().unwrap().len()}

#[cfg(test)]mod tests {
 use super::*;
 const TETRA:&str="HYPER-RATIONAL-001\n4 4\n0/1 0/1 0/1\n1/1 0/1 0/1\n0/1 1/1 0/1\n0/1 0/1 1/1\n0 2 1\n0 1 3\n0 3 2\n1 2 3\n";
 #[test]fn exact_pose_precedes_projection(){let m=[2.,0.,0.,0.,0.,0.,3.,0.,0.,-4.,0.,0.,3.,-5.,4.,1.];let s=realize_with_matrix(TETRA,&m).unwrap();assert!(s.contains("\"vertices\":[[3,-5,4],[5,-5,4],[3,-5,7],[3,-9,4]]"));assert!(s.contains("\"runtimeStrong\":true"));}
 #[test]fn singular_and_reflected_pose_refused(){let mut m=IDENTITY;m[0]=0.;assert!(realize_with_matrix(TETRA,&m).is_err());m[0]=-1.;assert!(realize_with_matrix(TETRA,&m).is_err());}
 #[test]fn projection_budget_fails_closed(){let mut m=IDENTITY;m[12]=1e15;assert!(realize_with_matrix(TETRA,&m).unwrap_err().contains("projection error budget"));}
 #[test]fn global_embedding_failure_is_not_diagnostic_only(){let bad="HYPER-RATIONAL-001\n8 8\n0/1 0/1 0/1\n1/1 0/1 0/1\n0/1 1/1 0/1\n0/1 0/1 1/1\n1/4 1/4 0/1\n5/4 1/4 0/1\n1/4 5/4 0/1\n1/4 1/4 1/1\n0 2 1\n0 1 3\n0 3 2\n1 2 3\n4 6 5\n4 5 7\n4 7 6\n5 6 7\n";assert!(realize(bad).unwrap_err().contains("global forbidden pair"));}
 #[test]fn negative_component_refused_even_with_positive_total(){let q=vec![[0.,0.,0.],[2.,0.,0.],[0.,2.,0.],[0.,0.,2.],[5.,0.,0.],[6.,0.,0.],[5.,1.,0.],[5.,0.,1.]];let f=vec![[0,2,1],[0,1,3],[0,3,2],[1,2,3],[4,5,6],[4,7,5],[4,6,7],[5,7,6]];assert!(shells::test_forest(&q,&f).is_err());}
 #[test]fn predicate_cases(){
  let q=vec![[0.,0.,0.],[4.,0.,0.],[0.,4.,0.],[4.,4.,0.],[1.,1.,0.],[1.,1.,2.],[1.,1.,-2.],[3.,1.,0.],[1.,3.,0.]];
  let v=integers(&q);
  assert!(!forbidden(&[0,1,2],&[1,3,2],&v)); // legitimate shared diagonal
  assert!(forbidden(&[0,1,2],&[4,7,8],&v)); // planar coverage overlap
  assert!(forbidden(&[0,1,2],&[5,6,7],&v)); // transverse crossing
  assert!(forbidden(&[0,1,2],&[0,1,2],&v)); // duplicate coverage
  assert!(!separation(&[0,1,2],&[4,7,8],&q));
 }
 #[test]fn interval_filter_never_discards_forbidden_test_pairs(){
  let mut seed=17u64;let mut next_int=||{seed=seed.wrapping_mul(6364136223846793005).wrapping_add(1);((seed>>32)%31) as f64-15.};
  for _ in 0..3000{let q:Vec<[f64;3]>=(0..6).map(|_|[next_int(),next_int(),next_int()]).collect();let v=integers(&q);for b in [[3,4,5],[0,4,5],[0,1,5]]{let a=[0,1,2];if !nonzero(&normal(&a,&v))||!nonzero(&normal(&b,&v)){continue;}if separation(&a,&b,&q){assert!(!forbidden(&a,&b,&v));}}}
 }
 #[test]fn typed_invalid_carrier(){assert!(realize("bad").is_err());}
 #[test]fn lazy_csp_pilot_preserves_nearest_satisfying_authority(){let s=realize_with_mode(TETRA,&IDENTITY,true).unwrap();assert!(s.contains("\"mode\":\"lazy-exact-finite-csp-v3\""));assert!(s.contains("\"iterations\":1"));assert!(s.contains("\"forbiddenIntersections\":0"));}
 #[test]#[ignore="explicit frozen-authority diagnostic"]fn lazy_csp_frozen_carrier_diagnostic(){let path=std::env::var("LAZY_CSP_CARRIER").expect("carrier path");let carrier=std::fs::read_to_string(path).unwrap();let(tx,rx)=std::sync::mpsc::channel::<()>();std::thread::spawn(move||{while rx.recv_timeout(std::time::Duration::from_secs(5)).is_err(){println!("pilot stage={} iterations={} phase={} states={} factors={}",STAGE.load(Ordering::Relaxed),PILOT_PROGRESS[1].load(Ordering::Relaxed),PILOT_PROGRESS[2].load(Ordering::Relaxed),PILOT_PROGRESS[0].load(Ordering::Relaxed),PILOT_PROGRESS[9].load(Ordering::Relaxed));}});let result=realize_with_mode(&carrier,&IDENTITY,true);let _=tx.send(());match result{Ok(s)=>println!("pilot success: {}",s.chars().take(700).collect::<String>()),Err(e)=>println!("pilot stop: {e}")};}
 #[test]fn underflow_filter_falls_back(){let q=vec![[0.,0.,0.],[2f64.powi(-600),0.,0.],[0.,2f64.powi(-600),0.],[2f64.powi(-602),2f64.powi(-602),0.],[2f64.powi(-601),2f64.powi(-602),0.],[2f64.powi(-602),2f64.powi(-601),0.]];assert!(!separation(&[0,1,2],&[3,4,5],&q));assert!(forbidden(&[0,1,2],&[3,4,5],&integers(&q)));}
 #[test]fn complete_bvh_pairs_equal_brute_aabb(){let boxes:Vec<_>=(0..80).map(|i|bvh::Bounds{lo:[(i%11) as f64,(i%7) as f64,0.],hi:[(i%11) as f64+2.,(i%7) as f64+3.,1.]}).collect();let expected:HashSet<_>=(0..boxes.len()).flat_map(|i|{let b=&boxes;(i+1..b.len()).filter(move|j|b[i].overlap(&b[*j])).map(move|j|(i,j))}).collect();let b=Bvh::new(boxes);let mut found=HashSet::new();let mut count=0;b.pairs(|pairs|->Result<(),()>{count+=pairs.len();found.extend(pairs);Ok(())}).unwrap();assert_eq!(count,found.len());assert_eq!(expected,found);}
}
