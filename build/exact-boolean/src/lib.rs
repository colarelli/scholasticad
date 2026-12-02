//! Exact stateless service. No render projection and no scene/publication API.
use hypermesh::{boolean, BooleanOp, BooleanProgram, MeshContext, PredicatePolicy, Point3, Real, Triangle, TriangleMesh};
use hyperlattice::Matrix4;
use std::sync::atomic::{AtomicUsize,Ordering};
const MAX:usize=32*1024*1024;
const ID:&str="hypermesh/0.1.0@55cc20ada8bc502f1b3c1651b422f0a040239060;STRICT;HYPER-RATIONAL-001;abi1";
static LEN:AtomicUsize=AtomicUsize::new(0);
#[cfg(target_arch="wasm32")]
#[link(wasm_import_module="env")]
unsafe extern "C" {fn now()->f64;}
fn clock()->f64 { #[cfg(target_arch="wasm32")] {unsafe{now()}} #[cfg(not(target_arch="wasm32"))] {std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs_f64()*1000.0} }
static mut TIMES:[f64;4]=[0.0;4];
type E=(&'static str,String);
fn invalid(s:&str)->E{("EXACT_PAYLOAD_INVALID",s.into())}
pub fn decode(s:&str)->Result<TriangleMesh,E>{
 if s.len()>MAX || !s.is_ascii() || s.contains('\r') || !s.ends_with('\n'){return Err(invalid("Invalid canonical text"));}
 let mut lines=s.lines();if lines.next()!=Some("HYPER-RATIONAL-001"){return Err(invalid("Unknown codec"));}
 let counts:Vec<_>=lines.next().ok_or(invalid("Missing counts"))?.split(' ').collect();
 if counts.len()!=2{return Err(invalid("Counts"));}
 let nv=counts[0].parse::<usize>().map_err(|_|invalid("Vertices"))?;
 let nf=counts[1].parse::<usize>().map_err(|_|invalid("Faces"))?;
 if nv==0||nf==0||nv>200000||nf>400000{return Err(invalid("Structural bounds"));}
 let mut positions=Vec::with_capacity(nv);let mut triangles=Vec::with_capacity(nf);
 for _ in 0..nv {
  let tokens:Vec<_>=lines.next().ok_or(invalid("Missing vertex"))?.split(' ').collect();if tokens.len()!=3{return Err(invalid("Vertex arity"));}
  let mut v=Vec::new();for t in tokens {
   let (n,d)=t.split_once('/').ok_or(invalid("Rational token"))?;
   let digits=n.strip_prefix('-').unwrap_or(n);
   if digits.is_empty()||d.is_empty()||digits.len()>2048||d.len()>2048||!digits.bytes().all(|b|b.is_ascii_digit())||!d.bytes().all(|b|b.is_ascii_digit())||d.bytes().all(|b|b==b'0'){return Err(invalid("Rational bounds"));}
   let r=t.parse::<Real>().map_err(|_|invalid("Rational parse"))?;
   if ratio(&r)?!=t{return Err(invalid("Noncanonical rational"));}v.push(r);
  }positions.push(Point3::new(v.remove(0),v.remove(0),v.remove(0)));
 }
 for _ in 0..nf {let tokens:Vec<_>=lines.next().ok_or(invalid("Missing face"))?.split(' ').collect();if tokens.len()!=3{return Err(invalid("Face arity"));}let mut indices=Vec::new();for t in tokens{let i=t.parse::<usize>().map_err(|_|invalid("Index"))?;if i>=nv||i.to_string()!=t{return Err(invalid("Index bounds"));}indices.push(i);}triangles.push(Triangle::new(indices[0],indices[1],indices[2]));}
 if lines.next().is_some(){return Err(invalid("Trailing data"));}Ok(TriangleMesh::new(positions,triangles))
}
fn ratio(x:&Real)->Result<String,E>{let r=x.exact_rational_normal_form().ok_or(invalid("Nonrational scalar"))?;Ok(format!("{}{}/{}",if matches!(x.immediate_sign(),Some(hyperreal::RealSign::Negative)){"-"}else{""},r.numerator(),r.denominator()))}
pub fn encode(m:&TriangleMesh)->Result<String,E>{let mut out=format!("HYPER-RATIONAL-001\n{} {}\n",m.positions.len(),m.triangles.len());for p in m.positions.iter(){out.push_str(&format!("{} {} {}\n",ratio(&p.x)?,ratio(&p.y)?,ratio(&p.z)?));}for t in m.triangles.iter(){out.push_str(&format!("{} {} {}\n",t.v0,t.v1,t.v2));}if out.len()>MAX{return Err(invalid("Result payload limit"));}Ok(out)}
fn transform(mesh:TriangleMesh,b:&[u8],ctx:&MeshContext)->Result<TriangleMesh,E>{
 let mut v=Vec::with_capacity(16);for c in b.chunks_exact(8){let f=f64::from_le_bytes(c.try_into().unwrap());if !f.is_finite(){return Err(("EXACT_TRANSFORM_UNSUPPORTED","Nonfinite matrix".into()));}v.push(Real::try_from(f).map_err(|_|("EXACT_TRANSFORM_UNSUPPORTED","Dyadic conversion".into()))?);}
 // Three matrixWorld is column-major. Affine, positive determinant only.
 let f:Vec<f64>=b.chunks_exact(8).map(|c|f64::from_le_bytes(c.try_into().unwrap())).collect();
 if f[3]!=0.0||f[7]!=0.0||f[11]!=0.0||f[15]!=1.0{return Err(("EXACT_TRANSFORM_UNSUPPORTED","Nonaffine matrix".into()));}
 let det=&v[0]*(&v[5]*&v[10]-&v[9]*&v[6])-&v[4]*(&v[1]*&v[10]-&v[9]*&v[2])+&v[8]*(&v[1]*&v[6]-&v[5]*&v[2]);
 if !matches!(det.immediate_sign(),Some(hyperreal::RealSign::Positive)){return Err(("EXACT_TRANSFORM_UNSUPPORTED","Singular or reflected matrix".into()));}
 let matrix=Matrix4::from_row_major(std::array::from_fn(|i|v[(i%4)*4+i/4].clone()));
 let out=mesh.try_transformed(ctx,&matrix).map_err(|e|("EXACT_TRANSFORM_UNSUPPORTED",format!("{e:?}")))?;
 if format!("{:?}",out.certainty)!="Certified"{return Err(("EXACT_TRANSFORM_UNSUPPORTED","Uncertified transform".into()));}Ok(out.into_value())
}
pub fn run(b:&[u8])->Result<String,E>{
 if b.len()<268||b.len()>2*MAX+268{return Err(invalid("Request size"));}let u=|o|u32::from_le_bytes(b[o..o+4].try_into().unwrap()) as usize;
 let op=u(0);let al=u(4);let bl=u(8);if al>MAX||bl>MAX||268+al+bl!=b.len(){return Err(invalid("Payload lengths"));}
 let start=clock();let a=decode(std::str::from_utf8(&b[268..268+al]).map_err(|_|invalid("UTF8"))?)?;
 if op==0{let decoded=clock();let encoded=encode(&a)?;unsafe{TIMES=[decoded-start,0.0,0.0,clock()-decoded];}return Ok(encoded);}let bb=decode(std::str::from_utf8(&b[268+al..]).map_err(|_|invalid("UTF8"))?)?;let decoded=clock();
 let ctx=MeshContext::new(PredicatePolicy::STRICT);let a=transform(a,&b[12..140],&ctx)?;let bb=transform(bb,&b[140..268],&ctx)?;let transformed=clock();
 let operation=match op{1=>BooleanOp::Union,2=>BooleanOp::Difference,3=>BooleanOp::Intersection,_=>return Err(invalid("Operation"))};
 let out=boolean(&ctx,&[a.as_ref(),bb.as_ref()],BooleanProgram::Operation(operation)).map_err(|e|("EXACT_BOOLEAN_FAILED",format!("{e:?}")))?;
 if format!("{:?}",out.certainty)!="Certified"{return Err(("EXACT_BOOLEAN_FAILED","Uncertified result".into()));}
 let batch=out.into_value();batch.validate().map_err(|e|("EXACT_BOOLEAN_FAILED",format!("{e:?}")))?;
 let mut meshes=batch.into_triangle_meshes().map_err(|e|("EXACT_BOOLEAN_FAILED",format!("{e:?}")))?;
 if meshes.len()!=1{return Err(("EXACT_BOOLEAN_FAILED","Unexpected result count".into()));}let result=meshes.remove(0);if result.triangles.is_empty(){return Err(("EXACT_BOOLEAN_EMPTY","No nonempty solid to publish".into()));}let kernel=clock();let encoded=encode(&result)?;unsafe{TIMES=[decoded-start,transformed-decoded,kernel-transformed,clock()-kernel];}Ok(encoded)
}
#[unsafe(no_mangle)] pub extern "C" fn abi_version()->u32{1}
#[unsafe(no_mangle)] pub extern "C" fn kernel_id_ptr()->usize{ID.as_ptr() as usize}
#[unsafe(no_mangle)] pub extern "C" fn kernel_id_len()->usize{ID.len()}
#[unsafe(no_mangle)] pub extern "C" fn phase_ms(i:usize)->f64{if i<4{unsafe{TIMES[i]}}else{0.0}}
#[unsafe(no_mangle)] pub extern "C" fn allocate(n:usize)->usize{if n>2*MAX+268{return 0;}Box::into_raw(vec![0u8;n].into_boxed_slice()) as *mut u8 as usize}
/// Caller owns both input and returned buffer; free each exactly once.
#[unsafe(no_mangle)] pub unsafe extern "C" fn deallocate(p:usize,n:usize){if p!=0{unsafe{drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(p as *mut u8,n)));}}}
#[unsafe(no_mangle)] pub unsafe extern "C" fn execute(p:usize,n:usize)->usize{let result=run(unsafe{std::slice::from_raw_parts(p as *const u8,n)});let bytes=match result{Ok(s)=>format!("OK\n{s}"),Err((code,msg))=>format!("ERROR\n{code}\n{msg}")}.into_bytes().into_boxed_slice();LEN.store(bytes.len(),Ordering::Relaxed);Box::into_raw(bytes) as *mut u8 as usize}
#[unsafe(no_mangle)] pub extern "C" fn output_len()->usize{LEN.load(Ordering::Relaxed)}
