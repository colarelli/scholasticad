// Exact dyadic predicates, with outward-rounded interval separation filters.
use num::{BigInt,Zero,Signed};
pub type P=[BigInt;3];
pub fn sub(a:&P,b:&P)->P {std::array::from_fn(|k|&a[k]-&b[k])}
pub fn cross(a:&P,b:&P)->P {[&a[1]*&b[2]-&a[2]*&b[1],&a[2]*&b[0]-&a[0]*&b[2],&a[0]*&b[1]-&a[1]*&b[0]]}
pub fn dot(a:&P,b:&P)->BigInt {&a[0]*&b[0]+&a[1]*&b[1]+&a[2]*&b[2]}
pub fn normal(t:&[usize;3],v:&[P])->P {cross(&sub(&v[t[1]],&v[t[0]]),&sub(&v[t[2]],&v[t[0]]))}
pub fn nonzero(n:&P)->bool {n.iter().any(|x|!x.is_zero())}
pub fn next(x:f64,up:bool)->f64 {if x.is_nan(){return x;}if x==0.0{return if up {f64::from_bits(1)}else{-f64::from_bits(1)};}if (up&&x==f64::INFINITY)||(!up&&x==f64::NEG_INFINITY){return x;}f64::from_bits(if (x>0.0)==up{x.to_bits()+1}else{x.to_bits()-1})}
#[derive(Clone,Copy,Debug)] pub struct I(pub f64,pub f64);
impl I {
 pub fn point(x:f64)->Self{Self(x,x)}
 pub fn sub(self,b:Self)->Self{Self(next(self.0-b.1,false),next(self.1-b.0,true))}
 pub fn add(self,b:Self)->Self{Self(next(self.0+b.0,false),next(self.1+b.1,true))}
 pub fn mul(self,b:Self)->Self {let p=[self.0*b.0,self.0*b.1,self.1*b.0,self.1*b.1];if p.iter().any(|x|x.is_nan()){return Self(f64::NEG_INFINITY,f64::INFINITY);}Self(next(p.into_iter().fold(f64::INFINITY,f64::min),false),next(p.into_iter().fold(f64::NEG_INFINITY,f64::max),true))}
}
pub fn isub(a:&[I;3],b:&[I;3])->[I;3]{std::array::from_fn(|k|a[k].sub(b[k]))}
pub fn icross(a:&[I;3],b:&[I;3])->[I;3]{[a[1].mul(b[2]).sub(a[2].mul(b[1])),a[2].mul(b[0]).sub(a[0].mul(b[2])),a[0].mul(b[1]).sub(a[1].mul(b[0]))]}
pub fn idot(a:&[I;3],b:&[I;3])->I{a[0].mul(b[0]).add(a[1].mul(b[1])).add(a[2].mul(b[2]))}
// Shewchuk orient2d first-stage error bound (1997). This is a sign certificate,
// not an epsilon decision: unresolved, underflow or overflow => exact fallback.
// No expansion implementation or external predicate code is copied here.
fn orient2_filter(a:[f64;3],b:[f64;3],c:[f64;3],axes:[usize;2])->i8 {
 let dx=a[axes[0]]-c[axes[0]];let dy=a[axes[1]]-c[axes[1]];
 let ex=b[axes[0]]-c[axes[0]];let ey=b[axes[1]]-c[axes[1]];
 for x in [dx,dy,ex,ey]{if !x.is_finite()||(x!=0.0&&!x.is_normal()){return 0;}}
 let l=dx*ey;let r=dy*ex;
 if !l.is_finite()||!r.is_finite()||(l!=0.0&&!l.is_normal())||(r!=0.0&&!r.is_normal())||(l==0.0&&dx!=0.0&&ey!=0.0)||(r==0.0&&dy!=0.0&&ex!=0.0){return 0;}
 let det=l-r;let sum=l.abs()+r.abs();let u=f64::EPSILON/2.0;let err=(3.0+16.0*u)*u*sum;
 if !det.is_finite()||!err.is_finite()||(det!=0.0&&!det.is_normal())||(sum!=0.0&&!err.is_normal()){return 0;}
 if det>err{1}else if -det>err{-1}else{0}
}
pub fn separation(a:&[usize;3],b:&[usize;3],q:&[[f64;3]])->bool{
 for axes in [[0,1],[0,2],[1,2]]{for (x,y) in [(a,b),(b,a)]{for k in 0..3{
  let l=(k+1)%3;let third=(k+2)%3;let own=orient2_filter(q[x[k]],q[x[l]],q[x[third]],axes);if own==0{continue;}
  let mut count=0;let mut safe=true;for i in y{if *i==x[k]||*i==x[l]{continue;}count+=1;let other=orient2_filter(q[x[k]],q[x[l]],q[*i],axes);if other==0||other==own{safe=false;break;}}
  if count>0&&safe{return true;}
 }}}
 for (x,y) in [(a,b),(b,a)]{let p=x.map(|i|q[i].map(I::point));let n=icross(&isub(&p[1],&p[0]),&isub(&p[2],&p[0]));let d:Vec<_>=y.iter().filter(|i|!x.contains(i)).map(|i|idot(&n,&isub(&q[*i].map(I::point),&p[0]))).collect();if !d.is_empty()&&(d.iter().all(|x|x.0>0.0)||d.iter().all(|x|x.1<0.0)){return true;}}
 // A strictly separating projected half-plane also separates the 3D triangles.
 // Known indexed edge endpoints may lie on the separator exactly: the only
 // possible remaining intersection is their legitimate common convex hull.
 for axes in [[0,1],[0,2],[1,2]] {for (x,y) in [(a,b),(b,a)] {for k in 0..3 {
  let l=(k+1)%3;let third=(k+2)%3;let base=q[x[k]];let end=q[x[l]];
  let dx=I::point(end[axes[0]]).sub(I::point(base[axes[0]]));let dy=I::point(end[axes[1]]).sub(I::point(base[axes[1]]));
  let orient=|p:[f64;3]|dx.mul(I::point(p[axes[1]]).sub(I::point(base[axes[1]]))).sub(dy.mul(I::point(p[axes[0]]).sub(I::point(base[axes[0]]))));
  let own=orient(q[x[third]]);if own.0<=0.0&&own.1>=0.0 {continue;}
  let mut count=0;let mut safe=true;for i in y {if *i==x[k]||*i==x[l]{continue;}count+=1;let side=orient(q[*i]);if !((own.0>0.0&&side.1<0.0)||(own.1<0.0&&side.0>0.0)){safe=false;break;}}
  if count>0&&safe{return true;}
 }}}
 false
}
fn inside(p:&P,den:&BigInt,t:&[&P;3],n:&P)->bool {(0..3).all(|k|{let rel=std::array::from_fn(|j|&p[j]-&t[k][j]*den);dot(n,&cross(&sub(t[(k+1)%3],t[k]),&rel))>=BigInt::zero()})}
fn allowed(p:&P,den:&BigInt,a:&[usize;3],b:&[usize;3],v:&[P])->bool{
 let shared:Vec<_>=a.iter().copied().filter(|i|b.contains(i)).collect();
 if shared.iter().any(|i|(0..3).all(|k|p[k]==&v[*i][k]*den)){return true;}
 if shared.len()==2 {let x=&v[shared[0]];let y=&v[shared[1]];let d=sub(y,x);let r:P=std::array::from_fn(|k|&p[k]-&x[k]*den);let r2:P=std::array::from_fn(|k|&p[k]-&y[k]*den);return !nonzero(&cross(&d,&r))&&dot(&r,&d)>=BigInt::zero()&&dot(&r2,&d)<=BigInt::zero();}false
}
// Returns true for ANY geometric intersection not exactly allowed by indexed topology.
pub fn forbidden(a:&[usize;3],b:&[usize;3],v:&[P])->bool{
 let nx=normal(a,v);let ny=normal(b,v);forbidden_cached(a,b,v,&nx,&ny)
}
pub fn forbidden_cached(a:&[usize;3],b:&[usize;3],v:&[P],nx:&P,ny:&P)->bool{
 let x=a.map(|i|&v[i]);let y=b.map(|i|&v[i]);
 let dx=y.each_ref().map(|p|dot(&nx,&sub(p,&x[0])));let dy=x.each_ref().map(|p|dot(&ny,&sub(p,&y[0])));
 if dx.iter().all(|d|d.is_positive())||dx.iter().all(|d|d.is_negative())||dy.iter().all(|d|d.is_positive())||dy.iter().all(|d|d.is_negative()){return false;}
 let one=BigInt::from(1);
 // Vertices on a triangle, including non-indexed contact.
 for (p,t,n,d) in [(&x,&y,&ny,&dy),(&y,&x,&nx,&dx)]{for k in 0..3{if d[k].is_zero()&&inside(&p[k],&one,t,n)&&!allowed(&p[k],&one,a,b,v){return true;}}}
 if dx.iter().all(Zero::is_zero)&&dy.iter().all(Zero::is_zero){
  let axis=(0..3).max_by_key(|k|nx[*k].abs()).unwrap();let axes:Vec<_>=(0..3).filter(|k|*k!=axis).collect();let u=axes[0];let w=axes[1];
  // Strict area SAT detects all positive-area overlap, including common corners.
  let mut area=true;for t in [&x,&y]{for k in 0..3{let e=sub(t[(k+1)%3],t[k]);let project=|p:&&P| -&e[w]*&p[u]+&e[u]*&p[w];let px=x.each_ref().map(project);let py=y.each_ref().map(project);if px.iter().max().unwrap()<=py.iter().min().unwrap()||py.iter().max().unwrap()<=px.iter().min().unwrap(){area=false;}}}if area{return true;}
  // Coplanar proper segment crossings. Collinear endpoint contacts were tested above.
  for i in 0..3{for j in 0..3{let e=sub(&x[(i+1)%3],&x[i]);let f=sub(&y[(j+1)%3],&y[j]);let r=sub(&y[j],&x[i]);let mut den=&e[u]*&f[w]-&e[w]*&f[u];if den.is_zero(){continue;}let mut t=&r[u]*&f[w]-&r[w]*&f[u];let mut s=&r[u]*&e[w]-&r[w]*&e[u];if den.is_negative(){den=-den;t=-t;s=-s;}if t>=BigInt::zero()&&t<=den&&s>=BigInt::zero()&&s<=den{let p=std::array::from_fn(|k|&x[i][k]*&den+&e[k]*&t);if !allowed(&p,&den,a,b,v){return true;}}}}
 }else{
  for (p,t,n,d) in [(&x,&y,&ny,&dy),(&y,&x,&nx,&dx)]{for k in 0..3{let l=(k+1)%3;if (d[k].is_positive()&&d[l].is_negative())||(d[k].is_negative()&&d[l].is_positive()){let mut den=&d[k]-&d[l];let mut point:P=std::array::from_fn(|j|&p[k][j]*&den+(&p[l][j]-&p[k][j])*&d[k]);if den.is_negative(){den=-den;point=point.map(|x|-x);}if inside(&point,&den,t,n)&&!allowed(&point,&den,a,b,v){return true;}}}}
 }
 false
}
