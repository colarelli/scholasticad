// Engineering performance decomposition ONLY. Not a realizer or strong validator.
// Exact embedding/intersection and source-error checks are intentionally not claimed.
use std::collections::{HashMap, HashSet};
use std::sync::Mutex;
static VERTICES: Mutex<Vec<f64>> = Mutex::new(Vec::new());
static FACES: Mutex<Vec<u32>> = Mutex::new(Vec::new());
static RESULT: Mutex<Vec<u8>> = Mutex::new(Vec::new());

#[unsafe(no_mangle)]
pub extern "C" fn vertices_alloc(n: usize) -> *mut f64 {
    let mut v = VERTICES.lock().unwrap(); v.clear(); v.resize(n, 0.0); v.as_mut_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn faces_alloc(n: usize) -> *mut u32 {
    let mut f = FACES.lock().unwrap(); f.clear(); f.resize(n, 0); f.as_mut_ptr()
}
fn root(p: &mut [usize], mut i: usize) -> usize {
    while p[i] != i { p[i] = p[p[i]]; i = p[i]; } i
}
fn unite(p: &mut [usize], a: usize, b: usize) {
    let a = root(p, a); let b = root(p, b); p[b] = a;
}
fn edge(a: u32, b: u32) -> (u32, u32) { if a < b {(a,b)} else {(b,a)} }
fn bits(x: f64) -> u64 { if x == 0.0 {0} else {x.to_bits()} }

fn census(v: &[f64], f: &[u32]) -> String {
    if v.len()%3 != 0 || f.len()%3 != 0 || v.iter().any(|x|!x.is_finite()) || f.iter().any(|i| *i as usize >= v.len()/3) {
        return "{\"error\":\"FINITE_REALIZATION_UNSUPPORTED\",\"reason\":\"invalid-buffer\"}".into();
    }
    let nv = v.len()/3; let nf = f.len()/3;
    let mut coordinate_ids = HashMap::with_capacity(nv);
    let mut canonical = Vec::with_capacity(nv);
    for p in v.chunks_exact(3) {
        let next=coordinate_ids.len() as u32;
        canonical.push(*coordinate_ids.entry([bits(p[0]),bits(p[1]),bits(p[2])]).or_insert(next));
    }
    let mut edges: HashMap<(u32,u32),(usize,i32,usize)> = HashMap::with_capacity(nf*2);
    let mut links: Vec<Vec<(u32,u32)>> = vec![Vec::new();nv];
    let mut parent: Vec<usize> = (0..nf).collect();
    let mut triangles=HashMap::with_capacity(nf);
    let mut duplicates=0;let mut opposite=0;
    for (fi,t) in f.chunks_exact(3).enumerate() {
        let ids=[canonical[t[0] as usize],canonical[t[1] as usize],canonical[t[2] as usize]];
        let mut key=ids;key.sort();
        let k=ids.iter().position(|x|*x==key[0]).unwrap();
        let orientation=[ids[k],ids[(k+1)%3],ids[(k+2)%3]];
        if let Some(old)=triangles.insert(key,orientation) { duplicates+=1;if old!=orientation {opposite+=1;} }
        for k in 0..3 {
            let a=t[k];let b=t[(k+1)%3];
            let e=edges.entry(edge(a,b)).or_insert((0,0,fi));
            if e.0>0 {unite(&mut parent,fi,e.2);}
            e.0+=1;e.1+=if a<b {1} else {-1};
            links[a as usize].push((b,t[(k+2)%3]));
        }
    }
    let boundary=edges.values().filter(|e|e.0==1).count();
    let overuse=edges.values().filter(|e|e.0>2).count();
    let winding=edges.values().filter(|e|e.1!=0).count();
    let mut bad_links=0;
    for link in links.iter().filter(|l|!l.is_empty()) {
        let mut graph:HashMap<u32,Vec<u32>>=HashMap::new();
        for &(a,b) in link {graph.entry(a).or_default().push(b);graph.entry(b).or_default().push(a);}
        let mut seen=HashSet::new();let mut todo=vec![*graph.keys().next().unwrap()];
        while let Some(a)=todo.pop() {if seen.insert(a) {todo.extend(&graph[&a]);}}
        if seen.len()!=graph.len()||graph.values().any(|a|a.len()!=2) {bad_links+=1;}
    }
    let mut components:HashMap<usize,(HashSet<u32>,usize,usize)>=HashMap::new();
    for (fi,t) in f.chunks_exact(3).enumerate() {
        let r=root(&mut parent,fi);let c=components.entry(r).or_default();c.2+=1;c.0.extend(t);
    }
    for e in edges.values() {let r=root(&mut parent,e.2);components.get_mut(&r).unwrap().1+=1;}
    let mut chi:Vec<i64>=components.values().map(|c|c.0.len() as i64-c.1 as i64+c.2 as i64).collect();chi.sort();
    format!("{{\"vertices\":{nv},\"triangles\":{nf},\"boundary\":{boundary},\"overuse\":{overuse},\"windingDefects\":{winding},\"duplicateTriangles\":{duplicates},\"oppositeDuplicates\":{opposite},\"badVertexLinks\":{bad_links},\"components\":{},\"euler\":{:?},\"scope\":\"TOPOLOGY_CENSUS_ONLY_NOT_STRONG_VALIDATION\"}}",components.len(),chi)
}
#[unsafe(no_mangle)]
pub extern "C" fn run_census() -> *const u8 {
    let s=census(&VERTICES.lock().unwrap(),&FACES.lock().unwrap());
    let mut r=RESULT.lock().unwrap();*r=s.into_bytes();r.as_ptr()
}
#[unsafe(no_mangle)]
pub extern "C" fn result_len() -> usize {RESULT.lock().unwrap().len()}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn tetrahedron() {
        let v=[0.,0.,0., 1.,0.,0., 0.,1.,0., 0.,0.,1.];
        let f=[0,2,1,0,1,3,0,3,2,1,2,3];
        let s=census(&v,&f);assert!(s.contains("\"boundary\":0"));assert!(s.contains("\"euler\":[2]"));assert!(s.contains("\"badVertexLinks\":0"));
        assert!(census(&v,&f[..9]).contains("\"boundary\":3"));
    }
}
