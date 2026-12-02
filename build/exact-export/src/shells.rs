//! Strict oriented shell forests. No repair or orientation normalization.
use super::*;
use num::Signed;

fn parts(n:usize,faces:&[F])->Vec<Vec<usize>> {
 fn root(p:&mut[usize],mut i:usize)->usize{while p[i]!=i{p[i]=p[p[i]];i=p[i];}i}
 let mut parent:Vec<_>=(0..n).collect();for t in faces{for k in 1..3{let a=root(&mut parent,t[0]);let b=root(&mut parent,t[k]);parent[b]=a;}}
 let mut groups=Vec::<Vec<usize>>::new();let mut ids=std::collections::BTreeMap::new();
 for(fi,t)in faces.iter().enumerate(){let r=root(&mut parent,t[0]);let next=groups.len();let id=*ids.entry(r).or_insert_with(||{groups.push(Vec::new());next});groups[id].push(fi);}groups
}
fn normal_r(p:&[RP],t:F)->RP{rcross(&rsub(&p[t[1]],&p[t[0]]),&rsub(&p[t[2]],&p[t[0]]))}
fn dot_r(a:&RP,b:&RP)->R{(0..3).map(|k|&a[k]*&b[k]).sum()}
fn enclosure(r:&R)->I{if let Some(x)=r.to_f64(){let lo=next(x,false);let hi=next(x,true);if lo.is_finite()&&hi.is_finite()&&dyadic(lo)<=*r&&*r<=dyadic(hi){return I(lo,hi);}}I(f64::NEG_INFINITY,f64::INFINITY)}
fn volume6(p:&[RP],f:&[F],part:&[usize])->R{part.iter().map(|fi|dot_r(&p[f[*fi][0]],&normal_r(p,f[*fi]))).sum()}
fn point_on_triangle(p:&RP,a:&RP,b:&RP,c:&RP)->bool {
 let n=rcross(&rsub(b,a),&rsub(c,a));if !dot_r(&n,&rsub(p,a)).is_zero(){return false;}
 let signs=[(a,b),(b,c),(c,a)].map(|(u,v)|dot_r(&n,&rcross(&rsub(v,u),&rsub(p,u))));
 signs.iter().all(|s|s>=&R::zero())
}
/// A boundary vertex of one separated connected shell is a valid witness
/// relative to every OTHER shell. Degenerate rays are retried, never displaced.
fn inside(point:&RP,p:&[RP],faces:&[F],part:&[usize],bounds:&(RP,RP),index:Option<(&Bvh,&[usize],usize)>)->Result<bool,String> {
 let(lo,hi)=bounds;
 if (0..3).any(|k|point[k]<lo[k]||point[k]>hi[k]){return Ok(false);}
 let origin=std::array::from_fn::<_,3,_>(|k|enclosure(&point[k]));let origin_lo=origin.map(|p|p.0);let origin_hi=origin.map(|p|p.1);let mut near=Vec::new();
 let index=if (0..3).all(|k|origin_lo[k].is_finite()&&origin_hi[k].is_finite()&&dyadic(origin_lo[k])<=point[k]&&point[k]<=dyadic(origin_hi[k])){index}else{None};
 let boundary:Vec<_>=if let Some((bvh,labels,id))=index{bvh.query(&bvh::Bounds{lo:origin_lo,hi:origin_hi},&mut near);near.iter().copied().filter(|fi|labels[*fi]==id).collect()}else{part.to_vec()};
 for fi in &boundary{let[a,b,c]=faces[*fi].map(|i|&p[i]);if point_on_triangle(point,a,b,c){return Err("SHELL_BOUNDARY_CONTACT".into());}}
 for k in 1i64..=64 {
  let direction=[1,k,k*k+1].map(|v|R::from_integer(BigInt::from(v)));let mut count=0;let mut ambiguous=false;
  let candidates:Vec<_>=if let Some((bvh,labels,id))=index{bvh.ray_query(origin_lo,origin_hi,[1.,k as f64,(k*k+1) as f64],&mut near);near.iter().copied().filter(|fi|labels[*fi]==id).collect()}else{part.to_vec()};
  for fi in &candidates{let[a,b,c]=faces[*fi].map(|i|&p[i]);let e1=rsub(b,a);let e2=rsub(c,a);let h=rcross(&direction,&e2);let mut det=dot_r(&e1,&h);let s=rsub(point,a);
   if det.is_zero(){if dot_r(&rcross(&e1,&e2),&s).is_zero(){ambiguous=true;break;}continue;}
   let mut u=dot_r(&s,&h);let q=rcross(&s,&e1);let mut v=dot_r(&direction,&q);let mut t=dot_r(&e2,&q);if det<R::zero(){det=-det;u=-u;v=-v;t=-t;}
   if u<R::zero()||v<R::zero()||&u+&v>det||t<R::zero(){continue;}
   if t.is_zero(){return Err("SHELL_BOUNDARY_CONTACT".into());}
   if u.is_zero()||v.is_zero()||u+v==det{ambiguous=true;break;}count+=1;
  }
  if !ambiguous{return Ok(count%2==1);}
 }
 Err("SHELL_CONTAINMENT_AMBIGUOUS".into())
}
struct Forest {parents:Vec<Option<usize>>,depths:Vec<usize>,volumes:Vec<R>,volume_bounds:Vec<(R,R)>,root_material:Vec<R>}
fn source_intervals(p:&[RP])->Vec<[I;3]>{p.iter().map(|point|std::array::from_fn(|k|enclosure(&point[k]))).collect()}
fn volume_bounds(p:&[RP],f:&[F],part:&[usize],intervals:Option<&[[I;3]]>)->(R,R){
 if let Some(ip)=intervals{let mut sum=I::point(0.);for fi in part{let t=f[*fi];sum=sum.add(idot(&ip[t[0]],&icross(&ip[t[1]],&ip[t[2]])));}if sum.0.is_finite()&&sum.1.is_finite()&&(sum.0>0.||sum.1<0.){return(dyadic(sum.0),dyadic(sum.1));}}
 let v=volume6(p,f,part);(v.clone(),v)
}
fn forest(p:&[RP],f:&[F],parts:&[Vec<usize>],filtered:bool,bvh:Option<&Bvh>)->Result<Forest,String> {
 // Outward interval arithmetic is a sign certificate, never an epsilon.
 // Unresolved sign or root material bound falls back to full exact rationals.
 let intervals:Option<Vec<[I;3]>>=if filtered{Some(source_intervals(p))}else{None};
 let n=parts.len();let mut contains=vec![BTreeSet::new();n];let mut volume_bounds:Vec<_>=parts.iter().map(|part|volume_bounds(p,f,part,intervals.as_deref())).collect();let mut volumes:Vec<_>=volume_bounds.iter().map(|(lo,_)|lo.clone()).collect();
 if n==1{if volumes[0]<=R::zero(){return Err("SHELL_ORIENTATION_BY_DEPTH".into());}return Ok(Forest{parents:vec![None],depths:vec![0],root_material:volumes.clone(),volumes,volume_bounds});}
 let mut labels=vec![usize::MAX;f.len()];let boxes:Vec<_>=parts.iter().enumerate().map(|(id,part)|{let mut lo=p[f[part[0]][0]].clone();let mut hi=lo.clone();for fi in part{labels[*fi]=id;for i in f[*fi]{for k in 0..3{lo[k]=lo[k].clone().min(p[i][k].clone());hi[k]=hi[k].clone().max(p[i][k].clone());}}}(lo,hi)}).collect();
 let shell_boxes=boxes.iter().map(|(lo,hi)|bvh::Bounds{lo:std::array::from_fn(|k|enclosure(&lo[k]).0),hi:std::array::from_fn(|k|enclosure(&hi[k]).1)}).collect();let shell_bvh=Bvh::new(shell_boxes);let mut candidates=Vec::new();
 for i in 0..n{let witness=&p[f[parts[i][0]][0]];let low=std::array::from_fn(|k|enclosure(&witness[k]).0);let high=std::array::from_fn(|k|enclosure(&witness[k]).1);shell_bvh.query(&bvh::Bounds{lo:low,hi:high},&mut candidates);candidates.sort_unstable();for &j in &candidates{if i!=j&&inside(witness,p,f,&parts[j],&boxes[j],bvh.map(|b|(b,labels.as_slice(),j)))?{contains[i].insert(j);}}}
 let depths:Vec<_>=contains.iter().map(BTreeSet::len).collect();let mut parents=vec![None;n];
 for i in 0..n {
  let ancestors:Vec<_>=contains[i].iter().copied().collect();
  for &j in &ancestors{if contains[j].contains(&i){return Err("SHELL_CONTAINMENT_CYCLE".into());}for &k in &ancestors{if j!=k&&!contains[j].contains(&k)&&!contains[k].contains(&j){return Err("SHELL_PARENT_AMBIGUOUS".into());}}if !contains[j].is_subset(&contains[i]){return Err("SHELL_CONTAINMENT_TRANSITIVITY".into());}}
  parents[i]=ancestors.into_iter().max_by_key(|j|depths[*j]);if let Some(j)=parents[i]{if depths[j]+1!=depths[i]{return Err("SHELL_DEPTH_INCONSISTENT".into());}}
  if volumes[i].is_zero()||(volumes[i]>R::zero())!=(depths[i]%2==0){return Err("SHELL_ORIENTATION_BY_DEPTH".into());}
 }
 let roots:Vec<_>=(0..n).map(|i|{let mut r=i;while let Some(j)=parents[r]{r=j;}r}).collect();let mut root_material=vec![R::zero();n];for i in 0..n{root_material[roots[i]]+=&volumes[i];}
 for i in 0..n{if parents[i].is_none()&&root_material[i]<=R::zero(){if filtered{root_material[i]=R::zero();for j in 0..n{if roots[j]==i{let exact=volume6(p,f,&parts[j]);volume_bounds[j]=(exact.clone(),exact.clone());volumes[j]=exact.clone();root_material[i]+=exact;}}}if root_material[i]<=R::zero(){return Err("SHELL_NONPOSITIVE_MATERIAL_VOLUME".into());}}}
 Ok(Forest{parents,depths,volumes,volume_bounds,root_material})
}

#[cfg(test)]mod tests {
 use super::*;
 fn carrier(shells:&[([i64;3],i64,bool)])->String{
  let mut vertices=Vec::new();let mut faces=Vec::new();for(origin,size,positive)in shells{let base=vertices.len();for d in [[0,0,0],[*size,0,0],[0,*size,0],[0,0,*size]]{vertices.push(std::array::from_fn::<_,3,_>(|k|origin[k]+d[k]));}for mut f in [[0,2,1],[0,1,3],[0,3,2],[1,2,3]]{if !positive{f.swap(1,2);}faces.push(f.map(|i|i+base));}}
  format!("HYPER-RATIONAL-001\n{} {}\n{}\n{}\n",vertices.len(),faces.len(),vertices.iter().map(|p|p.map(|v|format!("{v}/1")).join(" ")).collect::<Vec<_>>().join("\n"),faces.iter().map(|f|f.map(|v|v.to_string()).join(" ")).collect::<Vec<_>>().join("\n"))
 }
 #[test]fn negative_root_refused(){assert!(realize(&carrier(&[([0,0,0],10,false)])).unwrap_err().contains("SHELL_ORIENTATION_BY_DEPTH"));}
 #[test]fn positive_cavity_refused(){assert!(realize(&carrier(&[([0,0,0],30,true),([2,2,2],12,true)])).unwrap_err().contains("SHELL_ORIENTATION_BY_DEPTH"));}
 #[test]fn intersecting_shells_refused_before_orientation(){assert!(realize(&carrier(&[([0,0,0],10,true),([1,1,1],10,false)])).unwrap_err().contains("global forbidden pair"));}
 #[test]fn touching_shells_refused(){assert!(realize(&carrier(&[([0,0,0],30,true),([0,2,2],4,false)])).unwrap_err().contains("global forbidden pair"));}
 #[test]fn outside_cavity_refused(){assert!(realize(&carrier(&[([0,0,0],10,true),([20,0,0],2,false)])).unwrap_err().contains("SHELL_ORIENTATION_BY_DEPTH"));}
 #[test]fn cavity_certified(){let s=realize(&carrier(&[([0,0,0],30,true),([2,2,2],12,false)])).unwrap();assert!(s.contains("\"depths\":[0, 1]"));assert!(s.contains("\"componentVolumesPositive\":false"));}
 #[test]fn nested_island_certified(){let s=realize(&carrier(&[([0,0,0],30,true),([2,2,2],12,false),([3,3,3],2,true)])).unwrap();assert!(s.contains("\"depths\":[0, 1, 2]"));}
 #[test]fn wrong_island_refused(){assert!(realize(&carrier(&[([0,0,0],30,true),([2,2,2],12,false),([3,3,3],2,false)])).unwrap_err().contains("SHELL_ORIENTATION_BY_DEPTH"));}
 #[test]fn independent_root_and_cavity_certified(){let s=realize(&carrier(&[([0,0,0],30,true),([2,2,2],12,false),([50,0,0],3,true)])).unwrap();assert!(s.contains("\"roots\":2"));}
 #[test]fn coincident_shells_refused(){assert!(realize(&carrier(&[([0,0,0],10,true),([0,0,0],10,false)])).is_err());}
 #[test]fn volume_filter_encloses_exact_rational_sum(){
  let f=[[0,2,1],[0,1,3],[0,3,2],[1,2,3]];for k in 1..160i64{let p:Vec<RP>=(0..4).map(|i|std::array::from_fn(|a|R::new(BigInt::from((k+3*i+5*a as i64)*(a as i64+2)),BigInt::from(17+2*i+a as i64)))).collect();let ip:Vec<_>=p.iter().map(|p|p.clone().map(|r|{let x=r.to_f64().unwrap();I(next(x,false),next(x,true))})).collect();let part=[0,1,2,3];let(lo,hi)=volume_bounds(&p,&f,&part,Some(&ip));let exact=volume6(&p,&f,&part);assert!(lo<=exact&&exact<=hi);}
 }
 #[test]fn unresolved_volume_uses_exact_fallback(){let p=vec![[R::zero(),R::zero(),R::zero()],[dyadic(2f64.powi(-600)),R::zero(),R::zero()],[R::zero(),dyadic(2f64.powi(-600)),R::zero()],[R::zero(),R::zero(),dyadic(2f64.powi(-600))]];let f=[[0,2,1],[0,1,3],[0,3,2],[1,2,3]];let ip=vec![[I(f64::NEG_INFINITY,f64::INFINITY);3];4];let(lo,hi)=volume_bounds(&p,&f,&[0,1,2,3],Some(&ip));assert_eq!(lo,hi);assert!(lo>R::zero());}
 #[test]fn ray_broad_phase_never_discards_exact_slab_hit(){
  let boxes:Vec<_>=(0..75).map(|i|bvh::Bounds{lo:[(i%11)as f64-5.,(i%7)as f64-3.,(i%5)as f64-2.],hi:[(i%11)as f64-3.,(i%7)as f64-1.,(i%5)as f64]}).collect();let bvh=Bvh::new(boxes.clone());
  for i in -20..20i64{let p:RP=std::array::from_fn(|k|R::new(BigInt::from(i+3*k as i64),BigInt::from(17)));let lo=p.clone().map(|x|next(x.to_f64().unwrap(),false));let hi=p.clone().map(|x|next(x.to_f64().unwrap(),true));for d in [[1.,1.,2.],[1.,7.,50.],[1.,64.,4097.]]{let mut found=Vec::new();bvh.ray_query(lo,hi,d,&mut found);for(j,b)in boxes.iter().enumerate(){let mut enter=R::zero();let mut leave=None;for k in 0..3{let a=(dyadic(b.lo[k])-&p[k])/dyadic(d[k]);let z=(dyadic(b.hi[k])-&p[k])/dyadic(d[k]);enter=enter.max(a);leave=Some(leave.map(|v:R|v.min(z.clone())).unwrap_or(z));}if enter<=leave.unwrap(){assert!(found.contains(&j));}}}}
 }
}
#[cfg(test)]pub(super) fn test_forest(q:&[[f64;3]],f:&[F])->Result<(),String>{let p:Vec<_>=q.iter().map(|p|p.map(dyadic)).collect();forest(&p,f,&parts(q.len(),f),false,None).map(|_|())}
fn source_separation(p:&[RP],f:&[F],labels:&[usize],bvh:&Bvh)->Result<(),String> {
 let intervals=source_intervals(p);for t in f{let n=icross(&isub(&intervals[t[1]],&intervals[t[0]]),&isub(&intervals[t[2]],&intervals[t[0]]));if !n.iter().any(|i|i.0>0.||i.1<0.)&&normal_r(p,*t).iter().all(R::is_zero){return Err("SHELL_SOURCE_ZERO_AREA".into());}}
 bvh.pairs(|batch|->Result<(),String>{for &(a,b)in batch{if labels[a]==labels[b]{continue;}let ids:Vec<_>=f[a].into_iter().chain(f[b]).collect::<BTreeSet<_>>().into_iter().collect();let mut denominator=BigInt::from(1);for i in &ids{for r in &p[*i]{denominator=num::Integer::lcm(&denominator,r.denom());}}
  let points:Vec<P>=ids.iter().map(|i|p[*i].clone().map(|r|r.numer()*(&denominator/r.denom()))).collect();let ta=f[a].map(|i|ids.binary_search(&i).unwrap());let tb=f[b].map(|i|ids.binary_search(&i).unwrap());if forbidden(&ta,&tb,&points){return Err("SHELL_SOURCE_INTERSECTION_OR_CONTACT".into());}
 }Ok(())})
}
/// Finite global intersection validation MUST precede this call. Face lineage
/// maps components without approximate matching, even after legal contractions.
pub(super) fn certify(source:&[RP],original:&[F],source_bvh:&Bvh,vertices:&[[f64;3]],faces:&[F],finite_bvh:&Bvh,lineage:&[usize],timings:&mut Vec<(&'static str,f64)>)->Result<(String,bool),String> {
 let start=now();
 let source_parts=parts(source.len(),original);let n=source_parts.len();let mut labels=vec![usize::MAX;original.len()];for(i,part)in source_parts.iter().enumerate(){for fi in part{labels[*fi]=i;}}
 let finite_parts=parts(vertices.len(),faces);if finite_parts.len()!=n||lineage.len()!=faces.len(){return Err("SHELL_COMPONENT_LINEAGE".into());}
 let mut aligned=vec![Vec::new();n];for part in finite_parts{let id=labels[lineage[part[0]]];if !aligned[id].is_empty()||part.iter().any(|fi|labels[lineage[*fi]]!=id){return Err("SHELL_COMPONENT_LINEAGE".into());}aligned[id]=part;}
 phase(timings,"shellComponentExtraction",start);let start=now();if n>1{source_separation(source,original,&labels,source_bvh)?;}phase(timings,"exactShellSeparation",start);
 let start=now();let source_forest=forest(source,original,&source_parts,true,Some(source_bvh))?;phase(timings,"exactShellContainment",start);let start=now();let finite:Vec<RP>=vertices.iter().map(|p|p.map(dyadic)).collect();let finite_forest=forest(&finite,faces,&aligned,false,Some(finite_bvh))?;phase(timings,"finiteShellContainment",start);
 if source_forest.parents!=finite_forest.parents||source_forest.depths!=finite_forest.depths{return Err("SHELL_REALIZATION_CHANGED_CONTAINMENT".into());}
 let parents=finite_forest.parents.iter().map(|p|p.map(|i|i.to_string()).unwrap_or("null".into())).collect::<Vec<_>>().join(",");
 let witnesses:Vec<_>=aligned.iter().map(|part|part[0]).collect();
 let strings=|v:&[R]|v.iter().map(|r|format!("\"{}/{}\"",r.numer(),r.denom())).collect::<Vec<_>>().join(",");let signs:Vec<_>=finite_forest.volumes.iter().map(|v|if v.is_positive(){1}else{-1}).collect();let roots=finite_forest.parents.iter().filter(|p|p.is_none()).count();
 let bounds=source_forest.volume_bounds.iter().map(|(lo,hi)|format!("[\"{}/{}\",\"{}/{}\"]",lo.numer(),lo.denom(),hi.numer(),hi.denom())).collect::<Vec<_>>().join(",");
 let json=format!("{{\"contract\":\"oriented-shell-forest-v1\",\"sourceVerified\":true,\"finiteVerified\":true,\"strict\":true,\"components\":{n},\"roots\":{roots},\"witnessFaces\":{witnesses:?},\"parents\":[{parents}],\"depths\":{:?},\"orientationSigns\":{signs:?},\"sourceVolume6Bounds\":[{bounds}],\"sourceMaterialVolume6LowerBound\":[{}],\"finiteVolume6\":[{}],\"rootMaterialVolume6\":[{}]}}",finite_forest.depths,strings(&source_forest.root_material),strings(&finite_forest.volumes),strings(&finite_forest.root_material));
 Ok((json,signs.iter().all(|s|*s==1)))
}
