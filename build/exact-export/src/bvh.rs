#[derive(Clone,Copy,Debug)]pub struct Bounds{pub lo:[f64;3],pub hi:[f64;3]}
impl Bounds{pub fn overlap(&self,b:&Self)->bool{(0..3).all(|k|self.lo[k]<=b.hi[k]&&b.lo[k]<=self.hi[k])}}
pub fn bounds(t:&[usize;3],q:&[[f64;3]])->Bounds{Bounds{lo:std::array::from_fn(|k|t.iter().map(|i|q[*i][k]).fold(f64::INFINITY,f64::min)),hi:std::array::from_fn(|k|t.iter().map(|i|q[*i][k]).fold(f64::NEG_INFINITY,f64::max))}}
#[derive(Clone)]struct Node{b:Bounds,start:usize,end:usize,left:usize,right:usize}
#[derive(Clone)]pub struct Bvh{nodes:Vec<Node>,ids:Vec<usize>,pub boxes:Vec<Bounds>}
impl Bvh{
 // All production shell rays have strictly positive integer directions.
 // Outward-rounded slab intervals only discard a node on a certified miss.
 pub fn ray_query(&self,lo:[f64;3],hi:[f64;3],direction:[f64;3],out:&mut Vec<usize>){
  fn hit(b:&Bounds,lo:[f64;3],hi:[f64;3],d:[f64;3])->bool{let(mut enter,mut leave)=(0f64,f64::INFINITY);for k in 0..3{if !d[k].is_finite()||d[k]<=0.{return true;}let a=crate::predicates::next(crate::predicates::next(b.lo[k]-hi[k],false)/d[k],false);let z=crate::predicates::next(crate::predicates::next(b.hi[k]-lo[k],true)/d[k],true);if a.is_nan()||z.is_nan(){return true;}enter=enter.max(a);leave=leave.min(z);if enter>leave{return false;}}true}
  out.clear();let mut stack=Vec::new();if !self.nodes.is_empty(){stack.push(0);}while let Some(i)=stack.pop(){let n=&self.nodes[i];if !hit(&n.b,lo,hi,direction){continue;}if n.left==0{for id in &self.ids[n.start..n.end]{if hit(&self.boxes[*id],lo,hi,direction){out.push(*id);}}}else{stack.push(n.right);stack.push(n.left);}}
 }
 pub fn new(boxes:Vec<Bounds>)->Self{let mut tree=Self{nodes:Vec::new(),ids:(0..boxes.len()).collect(),boxes};if !tree.ids.is_empty(){tree.build(0,tree.ids.len());}tree}
 fn build(&mut self,start:usize,end:usize)->usize{let mut b=Bounds{lo:[f64::INFINITY;3],hi:[f64::NEG_INFINITY;3]};for i in &self.ids[start..end]{for k in 0..3{b.lo[k]=b.lo[k].min(self.boxes[*i].lo[k]);b.hi[k]=b.hi[k].max(self.boxes[*i].hi[k]);}}let id=self.nodes.len();self.nodes.push(Node{b,start,end,left:0,right:0});if end-start>12{let axis=(0..3).max_by(|a,bk|(b.hi[*a]-b.lo[*a]).total_cmp(&(b.hi[*bk]-b.lo[*bk]))).unwrap();let boxes=&self.boxes;let mid=(start+end)/2;self.ids[start..end].select_nth_unstable_by(mid-start,|a,c|(boxes[*a].lo[axis]+boxes[*a].hi[axis]).total_cmp(&(boxes[*c].lo[axis]+boxes[*c].hi[axis])).then(a.cmp(c)));let l=self.build(start,mid);let r=self.build(mid,end);self.nodes[id].left=l;self.nodes[id].right=r;}id}
 pub fn query(&self,b:&Bounds,out:&mut Vec<usize>){out.clear();if !self.nodes.is_empty(){self.walk(0,b,out);}}
 fn walk(&self,id:usize,b:&Bounds,out:&mut Vec<usize>){let n=&self.nodes[id];if !n.b.overlap(b){return;}if n.left==0{for i in &self.ids[n.start..n.end]{if self.boxes[*i].overlap(b){out.push(*i);}}}else{self.walk(n.left,b,out);self.walk(n.right,b,out);}}
 pub fn pairs<E>(&self,mut visit:impl FnMut(&[(usize,usize)])->Result<(),E>)->Result<(),E>{if !self.nodes.is_empty(){self.pair_walk(0,0,&mut visit)?;}Ok(())}
 fn pair_walk<E>(&self,a:usize,b:usize,visit:&mut impl FnMut(&[(usize,usize)])->Result<(),E>)->Result<(),E>{
  let x=&self.nodes[a];let y=&self.nodes[b];if !x.b.overlap(&y.b){return Ok(());}
  if a==b&&x.left!=0{self.pair_walk(x.left,x.left,visit)?;self.pair_walk(x.left,x.right,visit)?;self.pair_walk(x.right,x.right,visit)?;return Ok(());}
  if x.left==0&&y.left==0{let mut batch=[(0usize,0usize);144];let mut n=0;for i in &self.ids[x.start..x.end]{for j in &self.ids[y.start..y.end]{if (a==b&&i>=j)||!self.boxes[*i].overlap(&self.boxes[*j]){continue;}batch[n]=((*i).min(*j),(*i).max(*j));n+=1;}}if n>0{visit(&batch[..n])?;}return Ok(());}
  if x.left!=0&&(y.left==0||x.end-x.start>=y.end-y.start){self.pair_walk(x.left,b,visit)?;self.pair_walk(x.right,b,visit)?;}else{self.pair_walk(a,y.left,visit)?;self.pair_walk(a,y.right,visit)?;}Ok(())
 }
}
