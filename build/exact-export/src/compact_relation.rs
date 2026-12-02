//! Exact reduced decision DAG for one adjacent-domain geometric constraint.
//! Integer interval certificates may prove legality of whole finite boxes;
//! ambiguous singleton boxes use the unchanged exact production predicate.
use super::*;
use std::collections::{BTreeMap,BTreeSet};

const NODE_LIMIT:usize=200_000;
const BOX_LIMIT:usize=500_000;
const EXACT_LEAF_LIMIT:usize=20_000;

#[derive(Clone)]struct E {lo:BigInt,hi:BigInt}
impl E {
    fn point(x:BigInt)->Self{Self{lo:x.clone(),hi:x}}
    fn add(&self,b:&Self)->Self{Self{lo:&self.lo+&b.lo,hi:&self.hi+&b.hi}}
    fn sub(&self,b:&Self)->Self{Self{lo:&self.lo-&b.hi,hi:&self.hi-&b.lo}}
    fn mul(&self,b:&Self)->Self{let v=[&self.lo*&b.lo,&self.lo*&b.hi,&self.hi*&b.lo,&self.hi*&b.hi];Self{lo:v.iter().min().unwrap().clone(),hi:v.iter().max().unwrap().clone()}}
    fn positive(&self)->bool{self.lo>BigInt::zero()}
    fn negative(&self)->bool{self.hi<BigInt::zero()}
}
fn esub(a:&[E;3],b:&[E;3])->[E;3]{std::array::from_fn(|k|a[k].sub(&b[k]))}
fn ecross(a:&[E;3],b:&[E;3])->[E;3]{[a[1].mul(&b[2]).sub(&a[2].mul(&b[1])),a[2].mul(&b[0]).sub(&a[0].mul(&b[2])),a[0].mul(&b[1]).sub(&a[1].mul(&b[0]))]}
fn edot(a:&[E;3],b:&[E;3])->E{a[0].mul(&b[0]).add(&a[1].mul(&b[1])).add(&a[2].mul(&b[2]))}

#[derive(Clone)]pub(super) enum Node {False,True,Dead,Branch{position:usize,children:Vec<usize>}}
#[derive(Clone)]pub(super) struct Relation {
    pub nodes:Vec<Node>,pub root:usize,pub total:u64,pub accepted:u64,
    pub active_positions:Vec<usize>,pub certified_boxes:usize,pub exact_leaves:usize,
    pub boxes:usize,pub hash:u64,
    pub peak_live_nodes:usize,pub total_allocated_nodes:usize,pub reclaimed_nodes:usize,
}
impl Relation {
    pub fn constant(&self)->Option<bool>{if self.root==0{Some(false)}else if self.root==1{Some(true)}else{None}}
    pub fn contains(&self,tuple:&[u8])->bool{let mut node=self.root;loop{match &self.nodes[node]{Node::False=>return false,Node::True=>return true,Node::Dead=>unreachable!(),Node::Branch{position,children}=>node=children[tuple[*position] as usize]}}}
    pub fn supported(&self,scope:&[usize],domains:&[u8],position:usize,value:u8)->bool{
        fn visit(relation:&Relation,node:usize,scope:&[usize],domains:&[u8],position:usize,value:u8)->bool{
            match &relation.nodes[node]{Node::False=>false,Node::True=>true,Node::Dead=>unreachable!(),Node::Branch{position:at,children}=>{
                let mask=domains[scope[*at]];
                children.iter().enumerate().any(|(choice,&child)|mask&(1<<choice)!=0&&(*at!=position||choice as u8==value)&&visit(relation,child,scope,domains,position,value))
            }}
        }
        visit(self,self.root,scope,domains,position,value)
    }
}
#[derive(Clone,Copy)]pub(super) struct BuildInput<'a> {pub state:&'a State,pub faces:&'a [usize],pub ids:&'a [usize],pub values:&'a [Vec<f64>]}
struct Builder<'a>{input:BuildInput<'a>,scale:i32,integers:Vec<Vec<BigInt>>,vertices:Vec<usize>,nodes:Vec<Node>,intern:BTreeMap<(usize,Vec<usize>),usize>,boxes:usize,certified:usize,leaves:usize}
impl<'a> Builder<'a>{
    fn new(input:BuildInput<'a>)->Self{
        let scale=input.values.iter().flatten().filter(|&&x|x!=0.0).map(|&x|{let(_,e)=raw_integer(x);e}).min().unwrap_or(0).min(0);
        let integers=input.values.iter().map(|v|v.iter().map(|&x|integer_value(x,scale)).collect()).collect();
        let mut vertices=BTreeSet::new();for &fi in input.faces{vertices.extend(input.state.original[fi]);}
        Self{input,scale,integers,vertices:vertices.into_iter().collect(),nodes:vec![Node::False,Node::True],intern:BTreeMap::new(),boxes:0,certified:0,leaves:0}
    }
    fn ranges(&self,prefix:&[usize])->Vec<[E;3]>{
        let mut points:Vec<[E;3]>=self.vertices.iter().map(|&v|std::array::from_fn(|axis|E::point(integer_value(self.input.state.base_q[v][axis],self.scale)))).collect();
        for (position,&id) in self.input.ids.iter().enumerate(){let source=&self.integers[position];let (lo,hi)=if position<prefix.len(){let x=source[prefix[position]].clone();(x.clone(),x)}else{(source.iter().min().unwrap().clone(),source.iter().max().unwrap().clone())};let v=self.vertices.binary_search(&(id/3)).unwrap();points[v][id%3]=E{lo,hi};}
        points
    }
    fn legal_box(&self,prefix:&[usize])->bool{
        if self.input.faces.len()!=2{return false;}
        let points=self.ranges(prefix);
        let face=|fi:usize|self.input.state.original[fi].map(|v|&points[self.vertices.binary_search(&v).unwrap()]);
        let a=face(self.input.faces[0]);let b=face(self.input.faces[1]);
        for axis in 0..3{if a.iter().map(|p|&p[axis].hi).max().unwrap()<b.iter().map(|p|&p[axis].lo).min().unwrap()||b.iter().map(|p|&p[axis].hi).max().unwrap()<a.iter().map(|p|&p[axis].lo).min().unwrap(){return true;}}
        for (x,y) in [(a,b),(b,a)]{
            let normal=ecross(&esub(x[1],x[0]),&esub(x[2],x[0]));let signs:Vec<_>=y.iter().map(|p|edot(&normal,&esub(p,x[0]))).collect();
            if signs.iter().all(E::positive)||signs.iter().all(E::negative){return true;}
        }
        for axes in [[0,1],[0,2],[1,2]]{for (which,x,y) in [(0,a,b),(1,b,a)]{let xi=self.input.state.original[self.input.faces[which]];let yi=self.input.state.original[self.input.faces[1-which]];
            for k in 0..3{let l=(k+1)%3;let third=(k+2)%3;
                let orient=|p:&[E;3]|{let dx=x[l][axes[0]].sub(&x[k][axes[0]]);let dy=x[l][axes[1]].sub(&x[k][axes[1]]);dx.mul(&p[axes[1]].sub(&x[k][axes[1]])).sub(&dy.mul(&p[axes[0]].sub(&x[k][axes[0]])))};
                let own=orient(x[third]);if !own.positive()&&!own.negative(){continue;}
                let mut count=0;let mut safe=true;for j in 0..3{if yi[j]==xi[k]||yi[j]==xi[l]{continue;}count+=1;let side=orient(y[j]);if !(own.positive()&&side.negative()||own.negative()&&side.positive()){safe=false;break;}}
                if count>0&&safe{return true;}
            }
        }}false
    }
    // A strictly interior segment/triangle crossing is forbidden regardless
    // of the indexed shared-vertex/edge allowance. Every sign below is an
    // exact integer-interval certificate covering the entire finite box.
    fn forbidden_box(&self,prefix:&[usize])->bool{
        if self.input.faces.len()!=2{return false;}
        let points=self.ranges(prefix);
        let face=|fi:usize|self.input.state.original[fi].map(|v|&points[self.vertices.binary_search(&v).unwrap()]);
        let a=face(self.input.faces[0]);let b=face(self.input.faces[1]);
        for (x,y) in [(a,b),(b,a)]{
            let n=ecross(&esub(y[1],y[0]),&esub(y[2],y[0]));
            for k in 0..3{
                let l=(k+1)%3;let d0=edot(&n,&esub(x[k],y[0]));let d1=edot(&n,&esub(x[l],y[0]));
                for flip in [false,true]{
                    let (positive,negative)=if flip{(&d1,&d0)}else{(&d0,&d1)};
                    if !positive.positive()||!negative.negative(){continue;}
                    let (start,end)=if flip{(x[l],x[k])}else{(x[k],x[l])};
                    let den=positive.sub(negative);
                    let numerator: [E;3]=std::array::from_fn(|axis|start[axis].mul(&den).add(&end[axis].sub(&start[axis]).mul(positive)));
                    let inside=(0..3).all(|j|{
                        let rel: [E;3]=std::array::from_fn(|axis|numerator[axis].sub(&y[j][axis].mul(&den)));
                        edot(&n,&ecross(&esub(y[(j+1)%3],y[j]),&rel)).positive()
                    });
                    if inside{return true;}
                }
            }
        }
        false
    }
    fn exact_leaf(&self,prefix:&[usize])->bool{
        let mut points:Vec<_>=self.vertices.iter().map(|&v|self.input.state.base_q[v]).collect();
        for(position,&id)in self.input.ids.iter().enumerate(){let local=self.vertices.binary_search(&(id/3)).unwrap();points[local][id%3]=self.input.values[position][prefix[position]];}
        let ints=integers(&points);let remap=|fi:usize|self.input.state.original[fi].map(|v|self.vertices.binary_search(&v).unwrap());
        if self.input.faces.len()==2{!forbidden(&remap(self.input.faces[0]),&remap(self.input.faces[1]),&ints)}else{
            let fi=self.input.faces[0];let n=normal(&remap(fi),&ints);if !nonzero(&n){return false;}let t=self.input.state.original[fi];let source=rcross(&rsub(&self.input.state.p[t[1]],&self.input.state.p[t[0]]),&rsub(&self.input.state.p[t[2]],&self.input.state.p[t[0]]));(0..3).map(|k|&source[k]*R::from_integer(n[k].clone())).sum::<R>()>R::zero()
        }
    }
    fn build(&mut self,prefix:&mut Vec<usize>)->Result<(usize,u64),String>{
        self.boxes+=1;if self.boxes>BOX_LIMIT{return Err("RELATION_BUILD_EXHAUSTED:boxes".into());}
        let remaining=self.input.values[prefix.len()..].iter().map(|v|v.len() as u64).product::<u64>();
        if self.legal_box(prefix){self.certified+=1;return Ok((1,remaining));}
        if self.forbidden_box(prefix){self.certified+=1;return Ok((0,0));}
        if prefix.len()==self.input.ids.len(){self.leaves+=1;if self.leaves>EXACT_LEAF_LIMIT{return Err("RELATION_BUILD_EXHAUSTED:exactLeaves".into());}if self.leaves%1024==0{let _=now();}let yes=self.exact_leaf(prefix);return Ok((usize::from(yes),u64::from(yes)));}
        let position=prefix.len();let mut children=Vec::new();let mut accepted=0;
        for choice in 0..self.input.values[position].len(){prefix.push(choice);let(child,count)=self.build(prefix)?;prefix.pop();children.push(child);accepted+=count;}
        if children.iter().all(|&x|x==children[0]){return Ok((children[0],accepted));}
        let key=(position,children.clone());let id=if let Some(&id)=self.intern.get(&key){id}else{if self.nodes.len()>=NODE_LIMIT{return Err("RELATION_BUILD_EXHAUSTED:nodes".into());}let id=self.nodes.len();self.nodes.push(Node::Branch{position,children});self.intern.insert(key,id);id};Ok((id,accepted))
    }
}
pub(super) fn construct(input:BuildInput<'_>)->Result<Relation,String>{
    if input.faces.len()==2{
        return match super::atom_compact::construct(input){
            Err(e) if e.starts_with("COMPOSITION_PRECONDITION_GAP")&&input.values.iter().map(Vec::len).product::<usize>()<=100_000=>construct_direct(input),
            result=>result,
        };
    }
    construct_direct(input)
}
pub(super) fn construct_direct(input:BuildInput<'_>)->Result<Relation,String>{
    let total=input.values.iter().map(|v|v.len() as u64).product();let mut builder=Builder::new(input);
    let(root,accepted)=builder.build(&mut Vec::new()).map_err(|e|format!("{e}:boxes={}:certified={}:leaves={}:nodes={}:total={total}",builder.boxes,builder.certified,builder.leaves,builder.nodes.len()))?;
    let mut active=BTreeSet::new();let mut seen=BTreeSet::new();let mut pending=vec![root];while let Some(id)=pending.pop(){if !seen.insert(id){continue;}if let Node::Branch{position,children}=&builder.nodes[id]{active.insert(*position);pending.extend(children);}}
    let mut hash=14695981039346656037u64;let mut add=|x:u64|{hash=(hash^x).wrapping_mul(1099511628211);};
    for &fi in builder.input.faces{add(fi as u64);}for &id in builder.input.ids{add(id as u64);}for values in builder.input.values{for &value in values{add(value.to_bits());}}
    add(root as u64);for node in &builder.nodes{match node{Node::False=>add(0),Node::True=>add(1),Node::Dead=>unreachable!(),Node::Branch{position,children}=>{add(2);add(*position as u64);for &child in children{add(child as u64);}}}}
    let node_count=builder.nodes.len();
    Ok(Relation{nodes:builder.nodes,root,total,accepted,active_positions:active.into_iter().collect(),certified_boxes:builder.certified,exact_leaves:builder.leaves,boxes:builder.boxes,hash,peak_live_nodes:node_count,total_allocated_nodes:node_count,reclaimed_nodes:0})
}
