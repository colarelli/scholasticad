//! Compact finite pair relation from exact orient2d/orient3d sign diagrams.
//! This is production geometry only: no frozen relation or witness is loaded.
use super::*;
use compact_relation::{BuildInput,Node,Relation};
use std::collections::{BTreeMap,BTreeSet};

// A 12-coordinate orient3d atom has at most 3^12 = 531,441 finite leaves.
// The separate box/work bound still fails closed for pathological batches.
const ATOM_BOX_LIMIT:usize=4_000_000;
const ATOM_LEAF_LIMIT:usize=2_000_000;
const BOOL_NODE_LIMIT:usize=200_000;

#[derive(Clone)]struct Iv{lo:BigInt,hi:BigInt}
impl Iv{
 fn point(x:BigInt)->Self{Self{lo:x.clone(),hi:x}}
 fn add(&self,b:&Self)->Self{Self{lo:&self.lo+&b.lo,hi:&self.hi+&b.hi}}
 fn sub(&self,b:&Self)->Self{Self{lo:&self.lo-&b.hi,hi:&self.hi-&b.lo}}
 fn mul(&self,b:&Self)->Self{let x=[&self.lo*&b.lo,&self.lo*&b.hi,&self.hi*&b.lo,&self.hi*&b.hi];Self{lo:x.iter().min().unwrap().clone(),hi:x.iter().max().unwrap().clone()}}
 fn sign(&self)->Option<usize>{if self.hi<BigInt::zero(){Some(0)}else if self.lo>BigInt::zero(){Some(2)}else if self.lo==BigInt::zero()&&self.hi==BigInt::zero(){Some(1)}else{None}}
}
fn sub3(a:&[Iv;3],b:&[Iv;3])->[Iv;3]{std::array::from_fn(|k|a[k].sub(&b[k]))}
fn cross3(a:&[Iv;3],b:&[Iv;3])->[Iv;3]{[a[1].mul(&b[2]).sub(&a[2].mul(&b[1])),a[2].mul(&b[0]).sub(&a[0].mul(&b[2])),a[0].mul(&b[1]).sub(&a[1].mul(&b[0]))]}
fn dot3(a:&[Iv;3],b:&[Iv;3])->Iv{a[0].mul(&b[0]).add(&a[1].mul(&b[1])).add(&a[2].mul(&b[2]))}

#[derive(Clone,PartialEq,Eq,PartialOrd,Ord)]struct AtomKey{axis:Option<usize>,vertices:Vec<usize>}
#[derive(Clone)]pub(super) enum SignNode{Terminal,Branch{position:usize,children:Vec<usize>}}
pub(super) struct SignGraph {pub nodes:Vec<SignNode>,pub boxes:usize,pub certified:usize,pub leaves:usize}
pub(super) struct SignBuilder<'a>{compose:Compose<'a>}
impl<'a> SignBuilder<'a>{
 pub fn new(input:BuildInput<'a>)->Self{Self{compose:Compose::new(input,true)}}
 pub fn atom(&mut self,vertices:&[usize],axis:Option<usize>)->Result<(usize,bool),String>{
  if vertices.iter().copied().collect::<BTreeSet<_>>().len()!=vertices.len(){return Ok((1,false));}
  let mut parity=false;for i in 0..vertices.len(){for j in i+1..vertices.len(){if vertices[i]>vertices[j]{parity=!parity;}}}
  let mut sorted=vertices.to_vec();sorted.sort_unstable();let key=AtomKey{axis,vertices:sorted};
  if let Some(&root)=self.compose.sign_roots.get(&key){return Ok((root,parity));}
  let scope=self.compose.atom_scope(&key);let root=self.compose.sign_build(&key,&scope,0,&mut BTreeMap::new())?;
  if self.compose.signs.leaves>ATOM_LEAF_LIMIT{return Err("FACTORED_BUILD_EXHAUSTED:atomLeaves".into());}
  self.compose.sign_roots.insert(key,root);Ok((root,parity))
 }
 pub fn finish(self)->SignGraph{SignGraph{nodes:self.compose.signs.nodes,boxes:self.compose.signs.boxes,certified:self.compose.signs.certified,leaves:self.compose.signs.leaves}}
}
pub(super) fn check_factor_preconditions(input:BuildInput<'_>)->Result<(),String>{
 let mut c=Compose::new(input,true);let a=input.state.original[input.faces[0]];let b=input.state.original[input.faces[1]];
 for face in [a,b]{if c.nd(face)?!=1{return Err("FACTORED_PRECONDITION_GAP:degenerateDomain".into());}}
 for (x,y) in [(a,b),(b,a)]{for &v in &x{if y.contains(&v){continue;}for k in 0..3{
  let mut zero=Vec::new();for axis in 0..3{zero.push(c.t([y[k],y[(k+1)%3],v],axis)?[1]);}
  if c.dag.all(&zero)?!=0{return Err("FACTORED_PRECONDITION_GAP:unindexedEdgeCollinearity".into());}
 }}}Ok(())
}
struct Signs{nodes:Vec<SignNode>,unique:BTreeMap<(usize,Vec<usize>),usize>,boxes:usize,certified:usize,leaves:usize}
impl Signs{
 fn new()->Self{Self{nodes:vec![SignNode::Terminal;3],unique:BTreeMap::new(),boxes:0,certified:0,leaves:0}}
 fn make(&mut self,position:usize,children:Vec<usize>)->Result<usize,String>{
  if children.iter().all(|&c|c==children[0]){return Ok(children[0]);}
  let key=(position,children.clone());if let Some(&id)=self.unique.get(&key){return Ok(id);}
  if self.nodes.len()>=BOOL_NODE_LIMIT{return Err("RELATION_BUILD_EXHAUSTED:atomNodes".into());}
  let id=self.nodes.len();self.nodes.push(SignNode::Branch{position,children});self.unique.insert(key,id);Ok(id)
 }
}
struct BoolDag{
 nodes:Vec<Node>,unique:BTreeMap<(usize,Vec<usize>),usize>,
 apply_cache:BTreeMap<(u8,usize,usize),usize>,not_cache:BTreeMap<usize,usize>,domains:Vec<usize>,
 free:Vec<usize>,
 live_nodes:usize,peak_live_nodes:usize,total_allocated_nodes:usize,reclaimed_nodes:usize,
 last_collect_live:usize,collect_count:usize,
 phase:String,
}
impl BoolDag{
 fn new(domains:Vec<usize>)->Self{Self{nodes:vec![Node::False,Node::True],unique:BTreeMap::new(),apply_cache:BTreeMap::new(),not_cache:BTreeMap::new(),domains,free:Vec::new(),live_nodes:2,peak_live_nodes:2,total_allocated_nodes:2,reclaimed_nodes:0,last_collect_live:2,collect_count:0,phase:String::from("initial")}}
 fn make(&mut self,position:usize,children:Vec<usize>)->Result<usize,String>{
  if children.iter().all(|&c|c==children[0]){return Ok(children[0]);}
  let key=(position,children.clone());if let Some(&id)=self.unique.get(&key){return Ok(id);}
  let node=Node::Branch{position,children};
  let id=if let Some(id)=self.free.pop(){self.nodes[id]=node;id}else{
   if self.nodes.len()>=BOOL_NODE_LIMIT{return Err(format!("RELATION_BUILD_EXHAUSTED:relationNodes:phase={}:live={}:peakLive={}:allocated={}:reclaimed={}:free={}:unique={}:lastCollectLive={}:collections={}",self.phase,self.live_nodes,self.peak_live_nodes,self.total_allocated_nodes,self.reclaimed_nodes,self.free.len(),self.unique.len(),self.last_collect_live,self.collect_count));}
   let id=self.nodes.len();self.nodes.push(node);id
  };self.unique.insert(key,id);self.live_nodes+=1;self.total_allocated_nodes+=1;self.peak_live_nodes=self.peak_live_nodes.max(self.live_nodes);Ok(id)
 }
 fn collect(&mut self,roots:&[usize]){
  let mut live=BTreeSet::from([0,1]);let mut pending=roots.to_vec();
  while let Some(id)=pending.pop(){if !live.insert(id){continue;}match &self.nodes[id]{Node::Branch{children,..}=>pending.extend(children),Node::Dead=>panic!("dangling Boolean relation root"),_=>{}}}
  self.free.clear();
  let mut removed=0;for id in 2..self.nodes.len(){if !live.contains(&id){if !matches!(self.nodes[id],Node::Dead){removed+=1;}self.nodes[id]=Node::Dead;self.free.push(id);}}
  self.live_nodes-=removed;self.reclaimed_nodes+=removed;
  self.last_collect_live=self.live_nodes;self.collect_count+=1;
  self.unique.retain(|_,id|live.contains(id));self.apply_cache.clear();self.not_cache.clear();
 }
 fn at(&self,node:usize)->usize{match &self.nodes[node]{Node::Branch{position,..}=>*position,_=>usize::MAX}}
 fn child(&self,node:usize,position:usize,choice:usize)->usize{match &self.nodes[node]{Node::Branch{position:p,children} if *p==position=>children[choice],_=>node}}
 fn op(&mut self,kind:u8,a:usize,b:usize)->Result<usize,String>{
  if kind==0{if a==0||b==0{return Ok(0);}if a==1{return Ok(b);}if b==1||a==b{return Ok(a);}}
  else{if a==1||b==1{return Ok(1);}if a==0{return Ok(b);}if b==0||a==b{return Ok(a);}}
  let key=(kind,a.min(b),a.max(b));if let Some(&value)=self.apply_cache.get(&key){return Ok(value);}
  let pos=self.at(a).min(self.at(b));let mut children=Vec::new();
  for choice in 0..self.domains[pos]{let x=self.child(a,pos,choice);let y=self.child(b,pos,choice);children.push(self.op(kind,x,y)?);}
  let result=self.make(pos,children)?;self.apply_cache.insert(key,result);Ok(result)
 }
 fn and(&mut self,a:usize,b:usize)->Result<usize,String>{self.op(0,a,b)}
 fn or(&mut self,a:usize,b:usize)->Result<usize,String>{self.op(1,a,b)}
 fn not(&mut self,node:usize)->Result<usize,String>{
  if node<2{return Ok(1-node);}if let Some(&value)=self.not_cache.get(&node){return Ok(value);}
  let (pos,children)=match &self.nodes[node]{Node::Branch{position,children}=>(*position,children.clone()),_=>unreachable!()};
  let mut opposite=Vec::new();for child in children{opposite.push(self.not(child)?);}
  let result=self.make(pos,opposite)?;self.not_cache.insert(node,result);Ok(result)
 }
 fn all(&mut self,roots:&[usize])->Result<usize,String>{let mut result=1;for &r in roots{result=self.and(result,r)?;}Ok(result)}
 fn any(&mut self,roots:&[usize])->Result<usize,String>{let mut result=0;for &r in roots{result=self.or(result,r)?;}Ok(result)}
 fn count(&self,node:usize,start:usize,memo:&mut BTreeMap<(usize,usize),u64>)->u64{
  if node==0{return 0;}if node==1{return self.domains[start..].iter().map(|&n|n as u64).product();}
  if let Some(&count)=memo.get(&(node,start)){return count;}
  let (position,children)=match &self.nodes[node]{Node::Branch{position,children}=>(*position,children),_=>unreachable!()};
  let skip:u64=self.domains[start..position].iter().map(|&n|n as u64).product();
  let count=skip*children.iter().map(|&child|self.count(child,position+1,memo)).sum::<u64>();
  memo.insert((node,start),count);count
 }
}

struct Compose<'a>{
 input:BuildInput<'a>,scale:i32,domain_ints:Vec<Vec<BigInt>>,vertices:Vec<usize>,
 signs:Signs,dag:BoolDag,sign_roots:BTreeMap<AtomKey,usize>,atoms:BTreeMap<AtomKey,[usize;3]>,reclamation:bool,
}
impl<'a> Compose<'a>{
 fn new(input:BuildInput<'a>,reclamation:bool)->Self{
  let scale=input.values.iter().flatten().filter(|&&x|x!=0.0).map(|&x|raw_integer(x).1).min().unwrap_or(0).min(0);
  let domain_ints=input.values.iter().map(|v|v.iter().map(|&x|integer_value(x,scale)).collect()).collect();
  let mut vertices=BTreeSet::new();for &fi in input.faces{vertices.extend(input.state.original[fi]);}
  let dag=BoolDag::new(input.values.iter().map(Vec::len).collect());
  Self{input,scale,domain_ints,vertices:vertices.into_iter().collect(),signs:Signs::new(),dag,sign_roots:BTreeMap::new(),atoms:BTreeMap::new(),reclamation}
 }
 fn ranges(&self,assigned:&BTreeMap<usize,usize>)->Vec<[Iv;3]>{
  let mut points:Vec<[Iv;3]>=self.vertices.iter().map(|&v|std::array::from_fn(|axis|Iv::point(integer_value(self.input.state.base_q[v][axis],self.scale)))).collect();
  for(position,&id)in self.input.ids.iter().enumerate(){
   let values=&self.domain_ints[position];
   let (lo,hi)=if let Some(&choice)=assigned.get(&position){let x=values[choice].clone();(x.clone(),x)}else{(values.iter().min().unwrap().clone(),values.iter().max().unwrap().clone())};
   let v=self.vertices.binary_search(&(id/3)).unwrap();points[v][id%3]=Iv{lo,hi};
  }points
 }
 fn atom_interval(&self,key:&AtomKey,assigned:&BTreeMap<usize,usize>)->Iv{
  let points=self.ranges(assigned);
  let p=|i:usize|&points[self.vertices.binary_search(&key.vertices[i]).unwrap()];
  if let Some(axis)=key.axis{
   let axes=[[0,1],[0,2],[1,2]][axis];let(u,v)=(axes[0],axes[1]);
   p(1)[u].sub(&p(0)[u]).mul(&p(2)[v].sub(&p(0)[v])).sub(&p(1)[v].sub(&p(0)[v]).mul(&p(2)[u].sub(&p(0)[u])))
  }else{dot3(&cross3(&sub3(p(1),p(0)),&sub3(p(2),p(0))),&sub3(p(3),p(0)))}
 }
 fn atom_scope(&self,key:&AtomKey)->Vec<usize>{
  self.input.ids.iter().enumerate().filter_map(|(position,id)|{
   if !key.vertices.contains(&(id/3)){return None;}
   if let Some(axis)=key.axis{if ![[0,1],[0,2],[1,2]][axis].contains(&(id%3)){return None;}}
   Some(position)
  }).collect()
 }
 fn sign_build(&mut self,key:&AtomKey,scope:&[usize],depth:usize,assigned:&mut BTreeMap<usize,usize>)->Result<usize,String>{
  self.signs.boxes+=1;if self.signs.boxes>ATOM_BOX_LIMIT{return Err("RELATION_BUILD_EXHAUSTED:atomBoxes".into());}
  let sign=self.atom_interval(key,assigned).sign();
  if let Some(sign)=sign{if depth<scope.len(){self.signs.certified+=1;}else{self.signs.leaves+=1;}return Ok(sign);}
  if depth==scope.len(){return Err("RELATION_BUILD_ERROR:unresolvedExactAtom".into());}
  let position=scope[depth];let mut children=Vec::new();
  for choice in 0..self.input.values[position].len(){assigned.insert(position,choice);children.push(self.sign_build(key,scope,depth+1,assigned)?);}
  assigned.remove(&position);self.signs.make(position,children)
 }
 fn import_sign(&mut self,root:usize,target:usize,memo:&mut BTreeMap<(usize,usize),usize>)->Result<usize,String>{
  if root<3{return Ok(usize::from(root==target));}
  if let Some(&result)=memo.get(&(root,target)){return Ok(result);}
  let (pos,children)=match &self.signs.nodes[root]{SignNode::Branch{position,children}=>(*position,children.clone()),_=>unreachable!()};
  let mut converted=Vec::new();for child in children{converted.push(self.import_sign(child,target,memo)?);}
  let result=self.dag.make(pos,converted)?;memo.insert((root,target),result);Ok(result)
 }
 fn s(&mut self,vertices:&[usize],axis:Option<usize>)->Result<[usize;3],String>{
  if vertices.iter().copied().collect::<BTreeSet<_>>().len()!=vertices.len(){return Ok([0,1,0]);}
  let mut parity=false;for i in 0..vertices.len(){for j in i+1..vertices.len(){if vertices[i]>vertices[j]{parity=!parity;}}}
  let mut sorted=vertices.to_vec();sorted.sort_unstable();let key=AtomKey{axis,vertices:sorted};
  if !self.atoms.contains_key(&key){
   let root=if let Some(&root)=self.sign_roots.get(&key){root}else{
    let leaves_before=self.signs.leaves;
    let scope=self.atom_scope(&key);let root=self.sign_build(&key,&scope,0,&mut BTreeMap::new())?;
    if self.signs.leaves>ATOM_LEAF_LIMIT{return Err(format!("RELATION_BUILD_EXHAUSTED:atomLeaves:total={}:this={}:boxes={}:certified={}:atom={:?}-{:?}",self.signs.leaves,self.signs.leaves-leaves_before,self.signs.boxes,self.signs.certified,key.axis,key.vertices));}
    self.sign_roots.insert(key.clone(),root);root
   };
   let mut memo=BTreeMap::new();let mut signs=[0;3];for (target,slot)in signs.iter_mut().enumerate(){*slot=self.import_sign(root,target,&mut memo)?;}
   self.atoms.insert(key.clone(),signs);
  }
  let mut result=self.atoms[&key];if parity{result.swap(0,2);}Ok(result)
 }
 fn t(&mut self,t:[usize;3],axis:usize)->Result<[usize;3],String>{self.s(&t,Some(axis))}
 fn q(&mut self,v:[usize;4])->Result<[usize;3],String>{self.s(&v,None)}
 fn nd(&mut self,t:[usize;3])->Result<usize,String>{
  let mut nonzero=Vec::new();for axis in 0..3{let zero=self.t(t,axis)?[1];nonzero.push(self.dag.not(zero)?);}
  self.dag.any(&nonzero)
 }
 fn inside(&mut self,t:[usize;3],v:usize)->Result<usize,String>{
  let mut projections=Vec::new();
  for axis in 0..3{
   let own=self.t(t,axis)?;let mut edge=Vec::new();for k in 0..3{edge.push(self.t([t[k],t[(k+1)%3],v],axis)?);}
   let mut positive=vec![own[2]];let mut negative=vec![own[0]];
   for side in edge{positive.push(self.dag.not(side[0])?);negative.push(self.dag.not(side[2])?);}
   let pos=self.dag.all(&positive)?;let neg=self.dag.all(&negative)?;projections.push(self.dag.or(pos,neg)?);
  }self.dag.any(&projections)
 }
 fn plane(&mut self,t:[usize;3],v:usize)->Result<[usize;3],String>{self.q([t[0],t[1],t[2],v])}
 fn reclaim(&mut self,keep:&[usize]){
  if !self.reclamation{return;}
  // The exact sign DAG remains cached. Imported Boolean atom nodes are only
  // temporaries: they can be recreated from that immutable sign DAG when a
  // later term asks for the atom again. Only formula anchors survive GC.
  self.atoms.clear();self.dag.collect(keep);
 }
 fn build(mut self)->Result<Relation,String>{
  let a=self.input.state.original[self.input.faces[0]];let b=self.input.state.original[self.input.faces[1]];
  let dx=[self.plane(a,b[0])?,self.plane(a,b[1])?,self.plane(a,b[2])?];
  let dy=[self.plane(b,a[0])?,self.plane(b,a[1])?,self.plane(b,a[2])?];
  let mut early_terms=Vec::new();for signs in [&dx,&dy]{for sign in [0,2]{early_terms.push(self.dag.all(&signs.iter().map(|s|s[sign]).collect::<Vec<_>>())?);}}
  let early=self.dag.any(&early_terms)?;
  let mut cop_terms=Vec::new();cop_terms.extend(dx.iter().map(|s|s[1]));cop_terms.extend(dy.iter().map(|s|s[1]));let coplanar=self.dag.all(&cop_terms)?;
  let nd_a=self.nd(a)?;let nd_b=self.nd(b)?;let nd=self.dag.and(nd_a,nd_b)?;
  // The generic factor theorem is used only on fully nondegenerate domains.
  // Other cases retain the direct original-predicate builder.
  if nd!=1{return Err("COMPOSITION_PRECONDITION_GAP:degenerateDomain".into());}
  // A differently indexed point coincident with an edge is outside the
  // generic topology subclass. Zero in all projected orientations is a
  // conservative exact collinearity test (it may include points outside the
  // segment, so rejecting it cannot create an unsound relation).
  for (x,y) in [(a,b),(b,a)]{for &v in &x{if y.contains(&v){continue;}for k in 0..3{
   let mut zero=Vec::new();for axis in 0..3{zero.push(self.t([y[k],y[(k+1)%3],v],axis)?[1]);}
   if self.dag.all(&zero)?!=0{return Err("COMPOSITION_PRECONDITION_GAP:unindexedEdgeCollinearity".into());}
  }}}
  let base=self.dag.not(early)?;let cop_base=self.dag.and(base,coplanar)?;let not_cop=self.dag.not(coplanar)?;let cross_base=self.dag.and(base,not_cop)?;
  self.reclaim(&[early,coplanar,base,cop_base,cross_base]);
  let shared:Vec<_>=a.iter().copied().filter(|v|b.contains(v)).collect();
  let mut vertex_bad=0;
  for (x,y) in [(a,b),(b,a)]{for &v in &x{if y.contains(&v){continue;}let zero=self.plane(y,v)?[1];let inside=self.inside(y,v)?;let term=self.dag.all(&[base,zero,inside])?;vertex_bad=self.dag.or(vertex_bad,term)?;self.reclaim(&[early,coplanar,base,cop_base,cross_base,vertex_bad]);}}
  let mut crossing_bad=0;
  if shared.len()!=2{for (xi,(x,y)) in [(a,b),(b,a)].into_iter().enumerate(){for k in 0..3{
   self.dag.phase=format!("crossing-{xi}-{k}");
   let(p,q)=(x[k],x[(k+1)%3]);let u=self.plane(y,p)?;let v=self.plane(y,q)?;
   let opp1=self.dag.and(u[0],v[2])?;let opp2=self.dag.and(u[2],v[0])?;let opposite=self.dag.or(opp1,opp2)?;
   let mut edges=Vec::new();for j in 0..3{edges.push(self.q([p,q,y[j],y[(j+1)%3]])?);}
   let mut nonneg=Vec::new();let mut nonpos=Vec::new();let mut nonzero=Vec::new();
   for edge in edges{nonneg.push(self.dag.not(edge[0])?);nonpos.push(self.dag.not(edge[2])?);nonzero.push(self.dag.not(edge[1])?);}
   let nonneg=self.dag.all(&nonneg)?;let nonpos=self.dag.all(&nonpos)?;let oriented=self.dag.or(nonneg,nonpos)?;let nonzero=self.dag.any(&nonzero)?;
   let term=self.dag.all(&[cross_base,opposite,oriented,nonzero])?;crossing_bad=self.dag.or(crossing_bad,term)?;
   self.reclaim(&[early,coplanar,base,cop_base,cross_base,vertex_bad,crossing_bad]);
  }}}
  let mut area=0;
  for axis in 0..3{
   self.dag.phase=format!("area-{axis}");
   let ta=self.t(a,axis)?;let tb=self.t(b,axis)?;
   let na=self.dag.not(ta[1])?;let nb=self.dag.not(tb[1])?;
   let mut live=self.dag.all(&[cop_base,na,nb])?;
   for (x,y) in [(a,b),(b,a)]{for k in 0..3{
    let own=self.t(x,axis)?;let mut side=Vec::new();for &v in &y{side.push(self.t([x[k],x[(k+1)%3],v],axis)?);}
    let mut pos=vec![own[2]];let mut neg=vec![own[0]];
    for s in side{pos.push(self.dag.not(s[2])?);neg.push(self.dag.not(s[0])?);}
    let p=self.dag.all(&pos)?;let n=self.dag.all(&neg)?;let sep=self.dag.or(p,n)?;let keep=self.dag.not(sep)?;live=self.dag.and(live,keep)?;
    self.reclaim(&[early,coplanar,base,cop_base,cross_base,vertex_bad,crossing_bad,area,live]);
   }}
   area=self.dag.or(area,live)?;
  }
  let bad=self.dag.any(&[vertex_bad,crossing_bad,area])?;let legal=self.dag.not(bad)?;let valid=self.dag.and(base,legal)?;let root=self.dag.or(early,valid)?;
  // Drop composition intermediates and serialize only the final reachable DAG.
  fn copy(id:usize,source:&[Node],out:&mut Vec<Node>,memo:&mut BTreeMap<usize,usize>)->usize{
   if id<2{return id;}if let Some(&mapped)=memo.get(&id){return mapped;}
   let (position,children)=match &source[id]{Node::Branch{position,children}=>(*position,children),_=>unreachable!()};
   let children=children.iter().map(|&child|copy(child,source,out,memo)).collect();
   let mapped=out.len();out.push(Node::Branch{position,children});memo.insert(id,mapped);mapped
  }
  let mut nodes=vec![Node::False,Node::True];let root_compact=copy(root,&self.dag.nodes,&mut nodes,&mut BTreeMap::new());
  let mut active=BTreeSet::new();for node in &nodes{if let Node::Branch{position,..}=node{active.insert(*position);}}
  let total:u64=self.input.values.iter().map(|v|v.len() as u64).product();
  let accepted=self.dag.count(root,0,&mut BTreeMap::new());if accepted>total{return Err("RELATION_BUILD_ERROR:cardinality".into());}
  let mut hash=14695981039346656037u64;let mut add=|x:u64|{hash=(hash^x).wrapping_mul(1099511628211);};
  for &fi in self.input.faces{add(fi as u64);}for &id in self.input.ids{add(id as u64);}for values in self.input.values{for &value in values{add(value.to_bits());}}
  add(root_compact as u64);for node in &nodes{match node{Node::False=>add(0),Node::True=>add(1),Node::Dead=>unreachable!(),Node::Branch{position,children}=>{add(2);add(*position as u64);for &child in children{add(child as u64);}}}}
  Ok(Relation{nodes,root:root_compact,total,accepted,active_positions:active.into_iter().collect(),certified_boxes:self.signs.certified,exact_leaves:self.signs.leaves,boxes:self.signs.boxes,hash,peak_live_nodes:self.dag.peak_live_nodes,total_allocated_nodes:self.dag.total_allocated_nodes,reclaimed_nodes:self.dag.reclaimed_nodes})
 }
}
pub(super) fn construct(input:BuildInput<'_>)->Result<Relation,String>{Compose::new(input,true).build()}
#[cfg(test)]pub(super) fn construct_without_reclamation(input:BuildInput<'_>)->Result<Relation,String>{Compose::new(input,false).build()}
