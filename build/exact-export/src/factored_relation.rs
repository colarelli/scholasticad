//! Exact pair formula retained as sign and small Boolean constraints.
//! This is used only after the projected production relation exhausts its
//! deterministic build budget. Auxiliary variables never enter the authority.
use super::*;
use std::collections::{BTreeMap,BTreeSet};
use std::sync::Arc;

#[derive(Clone)]pub(super) enum Constraint {
 Sign {graph:Arc<atom_compact::SignGraph>,root:usize,parity:bool,positions:Vec<usize>},
 Table {tuples:Vec<Vec<u8>>},
}
#[derive(Clone)]pub(super) struct Piece {pub scope:Vec<usize>,pub relation:Constraint}
pub(super) struct Network {pub coordinate_ids:Vec<usize>,pub aux_domains:Vec<u8>,pub pieces:Vec<Piece>,pub sign_nodes:usize,pub sign_boxes:usize,pub sign_leaves:usize,pub table_rows:usize}

impl Constraint {
 pub fn supported(&self,scope:&[usize],domains:&[u8],position:usize,value:u8)->bool{
  match self {
   Self::Table{tuples}=>tuples.iter().any(|tuple|tuple.iter().enumerate().all(|(at,&choice)|
    domains[scope[at]]&(1<<choice)!=0&&(at!=position||choice==value))),
   Self::Sign{graph,root,parity,positions}=>{
    fn walk(graph:&atom_compact::SignGraph,node:usize,parity:bool,positions:&[usize],scope:&[usize],domains:&[u8],position:usize,value:u8)->bool{
     match &graph.nodes[node]{
      atom_compact::SignNode::Terminal=>{
       let sign=if parity{2-node}else{node};let at=positions.len();
       domains[scope[at]]&(1<<sign)!=0&&(at!=position||sign as u8==value)
      },
      atom_compact::SignNode::Branch{position:coordinate,children}=>{
       let at=positions.binary_search(coordinate).expect("sign support position");
       children.iter().enumerate().any(|(choice,&child)|
        domains[scope[at]]&(1<<choice)!=0&&(at!=position||choice as u8==value)&&
        walk(graph,child,parity,positions,scope,domains,position,value))
      }
     }
    }
    walk(graph,*root,*parity,positions,scope,domains,position,value)
   }
  }
 }
 pub fn holds(&self,scope:&[usize],choices:&[u8])->bool{
  match self{
   Self::Table{tuples}=>tuples.iter().any(|row|row.iter().enumerate().all(|(i,&v)|choices[scope[i]]==v)),
   Self::Sign{graph,root,parity,positions}=>{
    let mut node=*root;loop{match &graph.nodes[node]{atom_compact::SignNode::Terminal=>return choices[scope[positions.len()]] as usize==if *parity{2-node}else{node},
     atom_compact::SignNode::Branch{position,children}=>{let at=positions.binary_search(position).unwrap();node=children[choices[scope[at]] as usize];}}}
   }
  }
 }
}

struct Builder<'a>{input:compact_relation::BuildInput<'a>,signs:atom_compact::SignBuilder<'a>,aux:Vec<u8>,pieces:Vec<Piece>,cache:BTreeMap<(Vec<usize>,Option<usize>),usize>,table_rows:usize}
impl<'a> Builder<'a>{
 fn new(input:compact_relation::BuildInput<'a>)->Self{Self{input,signs:atom_compact::SignBuilder::new(input),aux:Vec::new(),pieces:Vec::new(),cache:BTreeMap::new(),table_rows:0}}
 fn auxiliary(&mut self,domain:u8)->usize{let id=self.input.ids.len()+self.aux.len();self.aux.push(domain);id}
 fn sign(&mut self,vertices:&[usize],axis:Option<usize>)->Result<usize,String>{
  let key=(vertices.to_vec(),axis);if let Some(&id)=self.cache.get(&key){return Ok(id);}
  let (root,parity)=self.signs.atom(vertices,axis)?;let id=self.auxiliary(0b111);
  // Store a temporary graph index; all sign pieces receive the same immutable
  // shared graph once every atom has been compiled.
  self.pieces.push(Piece{scope:vec![id],relation:Constraint::Sign{graph:Arc::new(atom_compact::SignGraph{nodes:Vec::new(),boxes:0,certified:0,leaves:0}),root,parity,positions:Vec::new()}});
  self.cache.insert(key,id);Ok(id)
 }
 fn table(&mut self,inputs:&[usize],output:usize,op:impl Fn(&[u8])->u8){
  let mut rows=Vec::new();
  fn walk(at:usize,inputs:&[usize],base:usize,aux:&[u8],row:&mut Vec<u8>,rows:&mut Vec<Vec<u8>>,op:&impl Fn(&[u8])->u8){
   if at==inputs.len(){let mut full=row.clone();full.push(op(row));rows.push(full);return;}
   let domain=aux[inputs[at]-base];for value in 0..3u8{if domain&(1<<value)!=0{row.push(value);walk(at+1,inputs,base,aux,row,rows,op);row.pop();}}
  }
  walk(0,inputs,self.input.ids.len(),&self.aux,&mut Vec::new(),&mut rows,&op);
  self.table_rows+=rows.len();let mut scope=inputs.to_vec();scope.push(output);self.pieces.push(Piece{scope,relation:Constraint::Table{tuples:rows}});
 }
 fn test(&mut self,s:usize,sign:u8)->usize{let out=self.auxiliary(0b11);self.table(&[s],out,move|v|u8::from(v[0]==sign));out}
 fn not(&mut self,x:usize)->usize{let out=self.auxiliary(0b11);self.table(&[x],out,|v|1-v[0]);out}
 fn and(&mut self,inputs:&[usize])->usize{if inputs.is_empty(){return self.constant(true);}let mut result=inputs[0];for &x in &inputs[1..]{let out=self.auxiliary(0b11);self.table(&[result,x],out,|v|v[0]&v[1]);result=out;}result}
 fn or(&mut self,inputs:&[usize])->usize{if inputs.is_empty(){return self.constant(false);}let mut result=inputs[0];for &x in &inputs[1..]{let out=self.auxiliary(0b11);self.table(&[result,x],out,|v|v[0]|v[1]);result=out;}result}
 fn constant(&mut self,value:bool)->usize{self.auxiliary(if value{0b10}else{0b01})}
 fn q(&mut self,v:[usize;4])->Result<usize,String>{self.sign(&v,None)}
 fn t(&mut self,v:[usize;3],axis:usize)->Result<usize,String>{self.sign(&v,Some(axis))}
 fn plane(&mut self,t:[usize;3],v:usize)->Result<usize,String>{self.q([t[0],t[1],t[2],v])}
 fn inside(&mut self,t:[usize;3],v:usize)->Result<usize,String>{
  let mut projections=Vec::new();for axis in 0..3{
   let own=self.t(t,axis)?;let mut positive=vec![self.test(own,2)];let mut negative=vec![self.test(own,0)];
   for k in 0..3{let side=self.t([t[k],t[(k+1)%3],v],axis)?;let neg=self.test(side,0);let pos=self.test(side,2);positive.push(self.not(neg));negative.push(self.not(pos));}
   let p=self.and(&positive);let n=self.and(&negative);projections.push(self.or(&[p,n]));
  }Ok(self.or(&projections))
 }
 fn formula(&mut self,a:[usize;3],b:[usize;3])->Result<usize,String>{
  let mut dx=Vec::new();let mut dy=Vec::new();for &v in &b{dx.push(self.plane(a,v)?);}for &v in &a{dy.push(self.plane(b,v)?);}
  let mut early_terms=Vec::new();for signs in [&dx,&dy]{for target in [0,2]{let terms=signs.iter().map(|&s|self.test(s,target)).collect::<Vec<_>>();early_terms.push(self.and(&terms));}}
  let early=self.or(&early_terms);let all_signs=dx.iter().chain(&dy).map(|&s|self.test(s,1)).collect::<Vec<_>>();let coplanar=self.and(&all_signs);
  let base=self.not(early);let not_cop=self.not(coplanar);let cop_base=self.and(&[base,coplanar]);let cross_base=self.and(&[base,not_cop]);
  let mut vertex_terms=Vec::new();for (x,y) in [(a,b),(b,a)]{for &v in &x{if y.contains(&v){continue;}let plane=self.plane(y,v)?;let zero=self.test(plane,1);let inside=self.inside(y,v)?;vertex_terms.push(self.and(&[base,zero,inside]));}}
  let vertex_bad=self.or(&vertex_terms);
  let shared=a.iter().filter(|v|b.contains(v)).count();let mut crossing_terms=Vec::new();
  if shared!=2{for (x,y) in [(a,b),(b,a)]{for k in 0..3{
   let p=x[k];let q=x[(k+1)%3];let u=self.plane(y,p)?;let v=self.plane(y,q)?;
   let un=self.test(u,0);let up=self.test(u,2);let vn=self.test(v,0);let vp=self.test(v,2);
   let o1=self.and(&[un,vp]);let o2=self.and(&[up,vn]);let opposite=self.or(&[o1,o2]);
   let mut nonneg=Vec::new();let mut nonpos=Vec::new();let mut nonzero=Vec::new();
   for j in 0..3{let e=self.q([p,q,y[j],y[(j+1)%3]])?;let n=self.test(e,0);let z=self.test(e,1);let po=self.test(e,2);nonneg.push(self.not(n));nonpos.push(self.not(po));nonzero.push(self.not(z));}
   let nn=self.and(&nonneg);let np=self.and(&nonpos);let oriented=self.or(&[nn,np]);let nz=self.or(&nonzero);
   crossing_terms.push(self.and(&[cross_base,opposite,oriented,nz]));
  }}}
  let crossing_bad=self.or(&crossing_terms);
  let mut area_axes=Vec::new();for axis in 0..3{
   let ta=self.t(a,axis)?;let tb=self.t(b,axis)?;let za=self.test(ta,1);let zb=self.test(tb,1);let na=self.not(za);let nb=self.not(zb);
   let mut live=self.and(&[cop_base,na,nb]);
   for (x,y) in [(a,b),(b,a)]{for k in 0..3{
    let own=self.t(x,axis)?;let mut pos=vec![self.test(own,2)];let mut neg=vec![self.test(own,0)];
    for &v in &y{let side=self.t([x[k],x[(k+1)%3],v],axis)?;let ps=self.test(side,2);let ns=self.test(side,0);pos.push(self.not(ps));neg.push(self.not(ns));}
    let p=self.and(&pos);let n=self.and(&neg);let separated=self.or(&[p,n]);let keep=self.not(separated);live=self.and(&[live,keep]);
   }}area_axes.push(live);
  }
  let area=self.or(&area_axes);let bad=self.or(&[vertex_bad,crossing_bad,area]);let good=self.not(bad);let valid=self.and(&[base,good]);Ok(self.or(&[early,valid]))
 }
 fn finish(mut self,legal:usize)->Network{
  self.aux[legal-self.input.ids.len()]=0b10;
  let graph=Arc::new(self.signs.finish());
  for piece in &mut self.pieces{if let Constraint::Sign{graph:target,root,positions,..}=&mut piece.relation{
   *target=graph.clone();let mut used=BTreeSet::new();let mut pending=vec![*root];let mut seen=BTreeSet::new();
   while let Some(id)=pending.pop(){if !seen.insert(id){continue;}if let atom_compact::SignNode::Branch{position,children}=&graph.nodes[id]{used.insert(*position);pending.extend(children);}}
   *positions=used.into_iter().collect();let sign_id=piece.scope[0];piece.scope=positions.iter().copied().chain([sign_id]).collect();
  }}
  Network{coordinate_ids:self.input.ids.to_vec(),aux_domains:self.aux,pieces:self.pieces,sign_nodes:graph.nodes.len(),sign_boxes:graph.boxes,sign_leaves:graph.leaves,table_rows:self.table_rows}
 }
}
pub(super) fn construct(input:compact_relation::BuildInput<'_>)->Result<Network,String>{
 if input.faces.len()!=2{return Err("FACTORED_UNSUPPORTED_CONSTRAINT".into());}
 atom_compact::check_factor_preconditions(input)?;
 let a=input.state.original[input.faces[0]];let b=input.state.original[input.faces[1]];
 let mut builder=Builder::new(input);let legal=builder.formula(a,b)?;Ok(builder.finish(legal))
}

#[cfg(test)]mod tests{
 use super::*;
 fn state(p:Vec<[f64;3]>,pair:[[usize;3];2])->State{
  let q=p.clone();let original=pair.to_vec();let mut stars=vec![Vec::new();p.len()];for(fi,t)in original.iter().enumerate(){for &v in t{stars[v].push(fi);}}
  let bvh=Bvh::new(original.iter().map(|t|bounds(t,&q)).collect());
  State{p:p.iter().map(|v|v.map(dyadic)).collect(),base_q:q.clone(),q:q.clone(),ip:integers(&q),ip_scale:integer_scale(&q),original:original.clone(),faces:original.into_iter().map(Some).collect(),parent:(0..p.len()).collect(),groups:(0..p.len()).map(|i|vec![i]).collect(),stars,identity:vec![true;p.len()],normals:HashMap::new(),bvh,changed:BTreeSet::new(),affected:BTreeSet::new(),accepted:vec![],rejected:0,tol2:dyadic(1e-8),local_pairs:0,representatives:vec![]}
 }
 fn network_accepts(network:&Network,choice:&[u8])->bool{
  let nc=network.coordinate_ids.len();let mut domains=choice.iter().map(|&v|1u8<<v).chain(network.aux_domains.iter().copied()).collect::<Vec<_>>();
  loop{let mut changed=false;for piece in &network.pieces{for (position,&variable) in piece.scope.iter().enumerate(){
   for value in 0..3u8{let bit=1u8<<value;if domains[variable]&bit!=0&&!piece.relation.supported(&piece.scope,&domains,position,value){domains[variable]&=!bit;changed=true;if domains[variable]==0{return false;}}}
  }}if !changed{break;}}
  assert!(domains[..nc].iter().all(|v|v.count_ones()==1));
  assert!(domains[nc..].iter().all(|v|v.count_ones()==1),"functional network must force every auxiliary after fixing coordinates");
  true
 }
 #[test]fn complete_small_domains_match_actual_pair_predicate(){
  let cases=vec![
   (state(vec![[0.,0.,0.],[4.,0.,0.],[0.,4.,0.],[1.,1.,2.],[1.,1.,-2.],[2.7,1.1,0.]],[[0,1,2],[3,4,5]]),vec![11,14]),
   (state(vec![[0.,0.,0.],[2.,0.,0.],[0.,2.,0.],[0.,0.,0.],[1.,-1.,1.],[-1.,1.,1.]],[[0,1,2],[0,4,5]]),vec![13,16]),
   (state(vec![[0.,0.,0.],[2.,0.,0.],[0.,2.,0.],[0.,0.,2.]],[[0,1,2],[0,1,3]]),vec![5,11]),
   (state(vec![[0.,0.,0.],[2.,0.,0.],[0.,2.,0.],[0.25,0.25,0.],[0.25,0.25,1.],[0.75,0.25,1.]],[[0,1,2],[3,4,5]]),vec![11,14]),
  ];
  let mut checked=0;for(case,(s,ids))in cases.into_iter().enumerate(){
   let values:Vec<_>=ids.iter().map(|&id|lazy_csp::candidate_values(s.base_q[id/3][id%3])).collect();
   let input=compact_relation::BuildInput{state:&s,faces:&[0,1],ids:&ids,values:&values};
   let network=construct(input).unwrap_or_else(|e|panic!("case {case}: {e}"));
   let monolithic=compact_relation::construct(input).unwrap();
   for a in 0..values[0].len(){for b in 0..values[1].len(){
    let mut q=s.base_q.clone();q[ids[0]/3][ids[0]%3]=values[0][a];q[ids[1]/3][ids[1]%3]=values[1][b];
    let production=!forbidden(&s.original[0],&s.original[1],&integers(&q));
    let factored=network_accepts(&network,&[a as u8,b as u8]);assert_eq!(factored,production,"ids={ids:?} tuple=({a},{b})");
    assert_eq!(monolithic.contains(&[a as u8,b as u8]),factored,"representation switch case {case}");checked+=1;
   }}
  }assert_eq!(checked,36);
 }
 #[test]#[ignore="explicit frozen-carrier factor build"]fn frozen_factor_4889_8525_fallback(){
  let carrier=std::fs::read_to_string(std::env::var("LAZY_CSP_CARRIER").unwrap()).unwrap();let mut words=carrier.split_whitespace();
  assert_eq!(words.next(),Some("HYPER-RATIONAL-001"));let nv:usize=words.next().unwrap().parse().unwrap();let nf:usize=words.next().unwrap().parse().unwrap();
  let mut p=Vec::new();for _ in 0..nv{p.push(std::array::from_fn(|_|{let s=words.next().unwrap();let(n,d)=s.split_once('/').unwrap();R::new(n.parse().unwrap(),d.parse().unwrap())}));}
  let mut original:Vec<[usize;3]>=Vec::new();for _ in 0..nf{original.push(std::array::from_fn(|_|words.next().unwrap().parse().unwrap()));}
  let q:Vec<[f64;3]>=p.iter().map(|point|std::array::from_fn(|axis|point[axis].to_f64().unwrap())).collect();let mut stars=vec![Vec::new();nv];for(fi,t)in original.iter().enumerate(){for &v in t{stars[v].push(fi);}}
  let bvh=Bvh::new(original.iter().map(|t|bounds(t,&q)).collect());let ip_scale=integer_scale(&q);
  let state=State{p,base_q:q.clone(),q:q.clone(),ip:integers_at_scale(&q,ip_scale),ip_scale,original:original.clone(),faces:original.into_iter().map(Some).collect(),parent:(0..nv).collect(),groups:(0..nv).map(|i|vec![i]).collect(),stars,identity:vec![false;nv],normals:HashMap::new(),bvh,changed:BTreeSet::new(),affected:BTreeSet::new(),accepted:vec![],rejected:0,tol2:dyadic(1e-8),local_pairs:0,representatives:vec![]};
  let faces=[4889,8525];let mut ids=BTreeSet::new();for &fi in &faces{for &v in &state.original[fi]{for axis in 0..3{ids.insert(v*3+axis);}}}let ids:Vec<_>=ids.into_iter().collect();
  let values:Vec<_>=ids.iter().map(|&id|lazy_csp::candidate_values(state.base_q[id/3][id%3])).collect();let input=compact_relation::BuildInput{state:&state,faces:&faces,ids:&ids,values:&values};
  let primary=match compact_relation::construct(input){Ok(_)=>panic!("frozen primary unexpectedly completed"),Err(e)=>e};assert!(primary.starts_with("RELATION_BUILD_EXHAUSTED"),"{primary}");
  let network=construct(input).unwrap();eprintln!("052 frozen factor: primary={primary}; coordinates={}; auxiliaries={}; pieces={}; signNodes={}; tableRows={}; signBoxes={}; signLeaves={}",ids.len(),network.aux_domains.len(),network.pieces.len(),network.sign_nodes,network.table_rows,network.sign_boxes,network.sign_leaves);
  assert!(network.sign_nodes<200_000);assert!(network.pieces.len()>100);
  let indices=[0,3,ids.len()/2,ids.len()-3];let mut controls=0;
  for a in 0..values[indices[0]].len(){for b in 0..values[indices[1]].len(){for c in 0..values[indices[2]].len(){for d in 0..values[indices[3]].len(){
   let mut choice=vec![0u8;ids.len()];for (position,value) in indices.into_iter().zip([a,b,c,d]){choice[position]=value as u8;}
   let mut q=state.base_q.clone();for (position,&id)in ids.iter().enumerate(){q[id/3][id%3]=values[position][choice[position] as usize];}
   let production=!forbidden(&state.original[faces[0]],&state.original[faces[1]],&integers(&q));
   assert_eq!(network_accepts(&network,&choice),production,"target tuple {choice:?}");controls+=1;
  }}}}eprintln!("052 frozen factor direct predicate controls={controls}, discrepancies=0");assert_eq!(controls,81);
 }
}
