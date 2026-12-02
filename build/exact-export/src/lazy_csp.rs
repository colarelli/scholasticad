//! Opt-in, bounded finite-domain CSP pilot with exact compact relations.
use super::*;
use std::collections::{BTreeMap,BTreeSet};
use std::sync::Arc;

const MAX_STATES:usize=100_000;
const MAX_FACTORS:usize=2_000;
const MAX_LAZY_ITERATIONS:usize=2_000;

#[derive(Default)] pub(super) struct Stats {
    pub iterations:usize,pub factors:usize,pub states:usize,pub relation_evaluations:usize,
    pub gac_removals:usize,pub exact_conflict_scans:usize,pub max_active_variables:usize,
    pub decompositions:usize,pub memo_hits:usize,
    pub relation_nodes:usize,pub certified_boxes:usize,pub exact_leaves:usize,
    pub relation_boxes:usize,pub constant_true:usize,pub relation_builds:usize,
    pub peak_live_nodes:usize,pub total_allocated_nodes:usize,pub reclaimed_nodes:usize,
    pub final_reachable_nodes:usize,
    pub factored_factors:usize,pub factored_pieces:usize,pub factored_sign_nodes:usize,pub factored_table_rows:usize,
    pub trace:Vec<String>,
}
impl Stats {pub fn json(&self)->String{format!("{{\"mode\":\"lazy-exact-finite-csp-v3\",\"iterations\":{},\"factors\":{},\"states\":{},\"relationNodes\":{},\"peakLiveNodes\":{},\"totalAllocatedNodes\":{},\"reclaimedNodes\":{},\"finalReachableNodes\":{},\"certifiedBoxes\":{},\"exactLeaves\":{},\"relationBoxes\":{},\"constantTrue\":{},\"relationBuilds\":{},\"factoredFactors\":{},\"factoredPieces\":{},\"factoredSignNodes\":{},\"factoredTableRows\":{},\"gacRemovals\":{},\"exactConflictScans\":{},\"maxActiveVariables\":{},\"decompositions\":{},\"memoHits\":{},\"trace\":[{}]}}",self.iterations,self.factors,self.states,self.relation_nodes,self.peak_live_nodes,self.total_allocated_nodes,self.reclaimed_nodes,self.final_reachable_nodes,self.certified_boxes,self.exact_leaves,self.relation_boxes,self.constant_true,self.relation_builds,self.factored_factors,self.factored_pieces,self.factored_sign_nodes,self.factored_table_rows,self.gac_removals,self.exact_conflict_scans,self.max_active_variables,self.decompositions,self.memo_hits,self.trace.join(","))}}

#[derive(Clone)] struct Variable {id:usize,values:Vec<f64>}
#[derive(Clone)] struct Factor {faces:Vec<usize>, ids:Vec<usize>, vars:Vec<usize>, active:Vec<usize>, relation:Option<Arc<compact_relation::Relation>>, factored:Option<Arc<factored_relation::Constraint>>, cache:BTreeMap<Vec<u8>,bool>}

type AuxKey=(usize,usize,usize);
#[derive(Default)] struct AuxRegistry {masks:BTreeMap<AuxKey,u8>,ids:BTreeMap<AuxKey,usize>}
impl AuxRegistry {
    // IDs are ranks in semantic-key order, never encodings of face IDs or
    // allocation order. Re-rank existing scopes whenever a new key is added.
    fn register(&mut self,faces:&[usize],masks:&[u8],coordinate_count:usize,factors:&mut [Factor])->Result<Vec<usize>,String>{
        let pair=(faces[0].min(faces[1]),faces[0].max(faces[1]));
        let old_reverse:BTreeMap<usize,AuxKey>=self.ids.iter().map(|(key,id)|(*id,*key)).collect();
        for (local,&mask) in masks.iter().enumerate(){if self.masks.get(&(pair.0,pair.1,local)).is_some_and(|previous|*previous!=mask){return Err("FACTORED_BUILD_EXHAUSTED:auxDomainMismatch".into());}}
        for (local,&mask) in masks.iter().enumerate(){
            let key=(pair.0,pair.1,local);
            self.masks.insert(key,mask);
        }
        let mut next=BTreeMap::new();
        for (rank,key) in self.masks.keys().enumerate(){
            let id=coordinate_count.checked_add(rank).ok_or("FACTORED_BUILD_EXHAUSTED:auxIdOverflow")?;
            u32::try_from(id).map_err(|_|"FACTORED_BUILD_EXHAUSTED:auxIdOverflow")?;
            next.insert(*key,id);
        }
        for factor in factors.iter_mut(){for id in &mut factor.ids{if let Some(key)=old_reverse.get(id){*id=next[key];}}}
        self.ids=next;
        Ok((0..masks.len()).map(|local|self.ids[&(pair.0,pair.1,local)]).collect())
    }
    fn domains(&self)->BTreeMap<usize,u8>{self.ids.iter().map(|(key,id)|(*id,self.masks[key])).collect()}
}

pub(super) fn candidate_values(nearest:f64)->Vec<f64>{
    let mut values=vec![nearest];for up in [false,true]{let x=next(nearest,up);if x.is_finite()&&!values.iter().any(|v|v.to_bits()==x.to_bits()){values.push(x);}}values
}
fn factor_variables(state:&State,faces:&[usize])->Vec<usize>{
    let mut ids=BTreeSet::new();for &fi in faces {for &vertex in &state.original[fi]{for axis in 0..3{ids.insert(vertex*3+axis);}}}ids.into_iter().collect()
}
// Exact single-move effects choose only the DAG variable ORDER. Every variable
// remains in the finite relation; a jointly necessary, individually inert
// coordinate is never pruned.
fn ordered_factor_variables(state:&State,faces:&[usize])->Vec<usize>{
    let mut ids=factor_variables(state,faces);
    let variables:Vec<_>=ids.iter().map(|&id|Variable{id,values:candidate_values(state.base_q[id/3][id%3])}).collect();
    let factor=Factor{faces:faces.to_vec(),ids:ids.clone(),vars:(0..ids.len()).collect(),active:Vec::new(),relation:None,factored:None,cache:BTreeMap::new()};
    let mut tuple=vec![0u8;ids.len()];let baseline=evaluate_factor(state,&factor,&variables,&tuple);
    let mut scores=Vec::new();for (position,var) in variables.iter().enumerate(){let mut score=0;for choice in 1..var.values.len(){tuple[position]=choice as u8;if evaluate_factor(state,&factor,&variables,&tuple)!=baseline{score+=1;}tuple[position]=0;}scores.push(score);}
    ids.sort_by_key(|id|(std::cmp::Reverse(scores[variables.iter().position(|v|v.id==*id).unwrap()]),*id));
    ids
}
fn evaluate_factor(state:&State,factor:&Factor,vars:&[Variable],tuple:&[u8])->bool{
    let mut vertex_ids=BTreeSet::new();for &fi in &factor.faces{vertex_ids.extend(state.original[fi]);}
    let vertex_ids:Vec<_>=vertex_ids.into_iter().collect();
    let mut points:Vec<[f64;3]>=vertex_ids.iter().map(|&v|state.base_q[v]).collect();
    for (position,&variable_index) in factor.vars.iter().enumerate(){let id=vars[variable_index].id;let v=id/3;let axis=id%3;let local=vertex_ids.binary_search(&v).unwrap();points[local][axis]=vars[variable_index].values[tuple[position] as usize];}
    let ints=integers(&points);
    let remap=|fi:usize|state.original[fi].map(|v|vertex_ids.binary_search(&v).unwrap());
    if factor.faces.len()==2 {let a=remap(factor.faces[0]);let b=remap(factor.faces[1]);!forbidden(&a,&b,&ints)}
    else {let fi=factor.faces[0];let t=remap(fi);let target=normal(&t,&ints);if !nonzero(&target){return false;}let source=state.original[fi];let s=rcross(&rsub(&state.p[source[1]],&state.p[source[0]]),&rsub(&state.p[source[2]],&state.p[source[0]]));(0..3).map(|k|&s[k]*R::from_integer(target[k].clone())).sum::<R>()>R::zero()}
}
fn factor_value(state:&State,factor:&mut Factor,vars:&[Variable],tuple:&[u8],stats:&mut Stats)->Result<bool,String>{
    if let Some(&cached)=factor.cache.get(tuple){return Ok(cached);}
    let legal=evaluate_factor(state,factor,vars,tuple);stats.relation_evaluations+=1;
    super::PILOT_PROGRESS[5].store(stats.relation_evaluations.min(u32::MAX as usize) as u32,Ordering::Relaxed);
    if stats.relation_evaluations%1024==0{let _=now();}
    // Cache is optional for correctness. Keep the memory bound deterministic.
    if factor.cache.len()<100_000{factor.cache.insert(tuple.to_vec(),legal);}Ok(legal)
}
fn supported(state:&State,factor:&mut Factor,vars:&[Variable],domains:&[u8],position:usize,value:u8,stats:&mut Stats)->Result<bool,String>{
    fn visit(state:&State,factor:&mut Factor,vars:&[Variable],domains:&[u8],position:usize,value:u8,at:usize,tuple:&mut Vec<u8>,stats:&mut Stats)->Result<bool,String>{
        if at==factor.vars.len(){return factor_value(state,factor,vars,tuple,stats);}
        let vi=factor.vars[at];let mask=domains[vi];
        for choice in 0..vars[vi].values.len(){if mask&(1<<choice)==0||(at==position&&choice as u8!=value){continue;}tuple.push(choice as u8);let found=visit(state,factor,vars,domains,position,value,at+1,tuple,stats)?;tuple.pop();if found{return Ok(true);}}
        Ok(false)
    }
    visit(state,factor,vars,domains,position,value,0,&mut Vec::with_capacity(factor.vars.len()),stats)
}
fn gac(state:&State,factors:&mut [Factor],vars:&[Variable],domains:&mut [u8],stats:&mut Stats)->Result<bool,String>{
    loop{let mut changed=false;
        for factor in factors.iter_mut(){let positions:Vec<usize>=if let Some(relation)=&factor.relation{relation.active_positions.clone()}else{(0..factor.vars.len()).collect()};for position in positions{let vi=factor.vars[position];for value in 0..vars[vi].values.len(){let bit=1u8<<value;if domains[vi]&bit==0{continue;}let supported=if let Some(relation)=&factor.relation{relation.supported(&factor.vars,domains,position,value as u8)}else{factor.factored.as_ref().unwrap().supported(&factor.vars,domains,position,value as u8)};if !supported{domains[vi]&=!bit;stats.gac_removals+=1;changed=true;if domains[vi]==0{return Ok(false);}}}}}
        if !changed{return Ok(true);}
    }
}
fn components(factors:&[Factor],domains:&[u8])->Vec<Vec<usize>>{
    let active:BTreeSet<_>=factors.iter().flat_map(|f|f.active.iter().copied()).filter(|&i|domains[i].count_ones()>1).collect();
    let mut remaining=active;let mut out=Vec::new();
    while let Some(&start)=remaining.iter().next(){let mut group=BTreeSet::from([start]);remaining.remove(&start);
        loop{let before=group.len();for factor in factors{if factor.active.iter().any(|v|group.contains(v)){for &v in &factor.active{if domains[v].count_ones()>1{group.insert(v);remaining.remove(&v);}}}}if group.len()==before{break;}}
        out.push(group.into_iter().collect());
    }out
}
fn solve(state:&State,factors:&mut [Factor],vars:&[Variable],domains:&mut Vec<u8>,stats:&mut Stats,memo:&mut BTreeSet<(Vec<Vec<usize>>,Vec<u8>)>)->Result<bool,String>{
    if stats.states>=MAX_STATES{return Err("SEARCH_EXHAUSTED".into());}stats.states+=1;
    super::PILOT_PROGRESS[0].store(stats.states.min(u32::MAX as usize) as u32,Ordering::Relaxed);
    if stats.states%256==0{let _=now();}
    if !gac(state,factors,vars,domains,stats)?{return Ok(false);}
    let key=(factors.iter().map(|f|f.faces.clone()).collect::<Vec<_>>(),domains.clone());
    if memo.contains(&key){stats.memo_hits+=1;return Ok(false);}
    let parts=components(factors,domains);
    if parts.len()>1{stats.decompositions+=1;for part in parts{let part_set:BTreeSet<_>=part.into_iter().collect();let mut sub:Vec<_>=factors.iter().filter(|f|f.active.iter().any(|v|part_set.contains(v))).cloned().collect();if !solve(state,&mut sub,vars,domains,stats,memo)?{memo.insert(key);return Ok(false);}}return Ok(true);}
    let mut degree=vec![0usize;vars.len()];for factor in factors.iter(){for &vi in &factor.active{degree[vi]+=1;}}
    let coordinate_count=state.base_q.len()*3;
    let selected=(0..vars.len()).filter(|&i|degree[i]>0&&domains[i].count_ones()>1).min_by_key(|&i|(usize::from(vars[i].id>=coordinate_count),domains[i].count_ones(),std::cmp::Reverse(degree[i]),vars[i].id));
    let Some(vi)=selected else{return Ok(true)};
    let old=domains.clone();for value in 0..vars[vi].values.len(){if old[vi]&(1<<value)==0{continue;}domains.clone_from(&old);domains[vi]=1<<value;if solve(state,factors,vars,domains,stats,memo)?{return Ok(true);}}
    domains.clone_from(&old);memo.insert(key);Ok(false)
}
fn assign(state:&mut State,vars:&[Variable],domains:&[u8]){
    state.q.clone_from(&state.base_q);for (i,var) in vars.iter().enumerate(){if var.id>=state.base_q.len()*3{continue;}let choice=domains[i].trailing_zeros() as usize;state.q[var.id/3][var.id%3]=var.values[choice];}
    state.ip_scale=integer_scale(&state.q);state.ip=integers_at_scale(&state.q,state.ip_scale);
    state.representatives.clear();for i in 0..state.q.len(){state.identity[i]=(0..3).all(|axis|state.p[i][axis]==dyadic(state.q[i][axis]));if state.q[i]!=state.base_q[i]{state.representatives.push((i,state.q[i]));}}
}
/// `oracle` must return a complete-support exact geometric conflict, or None
/// only when its full constraint inventory has passed. The final production
/// validator still runs after this pilot returns a candidate.
pub(super) fn run<F>(mut state:State,mut oracle:F,stats:&mut Stats)->Result<State,String>
where F:FnMut(&mut State)->Result<Option<representatives::Conflict>,String>{
    if !state.accepted.is_empty()||state.faces.iter().copied().ne(state.original.iter().copied().map(Some)){return Err("REPRESENTATIVE_NO_CERTIFIED_CANDIDATE".into());}
    let mut factors=Vec::<Factor>::new();let mut known=BTreeSet::<Vec<usize>>::new();let mut aux_domains=BTreeMap::<usize,u8>::new();
    let mut aux_registry=AuxRegistry::default();
    for iteration in 0..MAX_LAZY_ITERATIONS{
        stats.iterations=iteration+1;stats.exact_conflict_scans+=1;
        super::PILOT_PROGRESS[2].store(1,Ordering::Relaxed);
        super::PILOT_PROGRESS[1].store(stats.iterations.min(u32::MAX as usize) as u32,Ordering::Relaxed);
        let conflict=oracle(&mut state)?;let Some(conflict)=conflict else{stats.trace.push(format!("{{\"iteration\":{},\"validator\":\"PASS\"}}",iteration+1));return Ok(state)};
        if !known.insert(conflict.faces.clone()){return Err("VALIDATOR_RELATION_MISMATCH".into());}
        if known.len()>MAX_FACTORS{return Err("SEARCH_EXHAUSTED".into());}
        let new_ids=factor_variables(&state,&conflict.faces);
        let values:Vec<_>=new_ids.iter().map(|id|candidate_values(state.base_q[id/3][id%3])).collect();
        let input=compact_relation::BuildInput{state:&state,faces:&conflict.faces,ids:&new_ids,values:&values};
        super::PILOT_PROGRESS[2].store(2,Ordering::Relaxed);
        let built=compact_relation::construct(input);stats.relation_builds+=1;
        let mut additions=Vec::new();let relation_evidence;
        match built {
          Ok(relation)=>{
            relation_evidence=format!("\"factor\":{:?},\"representation\":\"MONOLITHIC\",\"arity\":{},\"nodes\":{},\"hash\":\"{:016x}\",\"total\":{},\"legal\":{},\"certifiedBoxes\":{},\"exactLeaves\":{},\"buildBoxes\":{},\"activeSupport\":{},\"peakLiveNodes\":{},\"totalAllocatedNodes\":{},\"reclaimedNodes\":{},\"finalReachableNodes\":{}",conflict.faces,new_ids.len(),relation.nodes.len(),relation.hash,relation.total,relation.accepted,relation.certified_boxes,relation.exact_leaves,relation.boxes,relation.active_positions.len(),relation.peak_live_nodes,relation.total_allocated_nodes,relation.reclaimed_nodes,relation.nodes.len());
            stats.relation_nodes+=relation.nodes.len();stats.peak_live_nodes=stats.peak_live_nodes.max(relation.peak_live_nodes);stats.total_allocated_nodes+=relation.total_allocated_nodes;stats.reclaimed_nodes+=relation.reclaimed_nodes;stats.final_reachable_nodes+=relation.nodes.len();stats.certified_boxes+=relation.certified_boxes;stats.exact_leaves+=relation.exact_leaves;stats.relation_boxes+=relation.boxes;
            if relation.constant()==Some(true){stats.constant_true+=1;return Err("VALIDATOR_RELATION_MISMATCH:constantTrue".into());}
            if relation.constant()==Some(false){return Err("KNOWN_CSP_UNSAT".into());}
            additions.push(Factor{faces:conflict.faces.clone(),ids:new_ids.clone(),vars:Vec::new(),active:Vec::new(),relation:Some(Arc::new(relation)),factored:None,cache:BTreeMap::new()});
          }
          Err(e) if e.starts_with("RELATION_BUILD_EXHAUSTED")=>{
            super::PILOT_PROGRESS[2].store(3,Ordering::Relaxed);
            if conflict.faces.len()!=2{return Err(format!("MONOLITHIC_BUILD_EXHAUSTED:{e}"));}
            let network=factored_relation::construct(input).map_err(|gap|format!("FACTORED_BUILD_EXHAUSTED:{gap}:P:{:?}",conflict.faces))?;
            if network.aux_domains.len()>=10_000{return Err("FACTORED_BUILD_EXHAUSTED:auxCount".into());}
            let coordinate_count=state.base_q.len().checked_mul(3).ok_or("FACTORED_BUILD_EXHAUSTED:auxIdOverflow")?;
            let aux_ids=aux_registry.register(&conflict.faces,&network.aux_domains,coordinate_count,&mut factors)?;
            aux_domains=aux_registry.domains();
            relation_evidence=format!("\"factor\":{:?},\"representation\":\"FACTORED\",\"monolithicStatus\":\"{}\",\"arity\":{},\"signNodes\":{},\"signBoxes\":{},\"signLeaves\":{},\"tableRows\":{},\"auxiliaryVariables\":{},\"constraints\":{}",conflict.faces,e,new_ids.len(),network.sign_nodes,network.sign_boxes,network.sign_leaves,network.table_rows,network.aux_domains.len(),network.pieces.len());
            stats.factored_factors+=1;stats.factored_pieces+=network.pieces.len();stats.factored_sign_nodes+=network.sign_nodes;stats.factored_table_rows+=network.table_rows;
            super::PILOT_PROGRESS[6].store(aux_domains.len().min(u32::MAX as usize) as u32,Ordering::Relaxed);
            super::PILOT_PROGRESS[7].store(stats.factored_factors.min(u32::MAX as usize) as u32,Ordering::Relaxed);
            for piece in network.pieces {let scope=piece.scope.iter().map(|&local|if local<new_ids.len(){new_ids[local]}else{aux_ids[local-new_ids.len()]}).collect();
                additions.push(Factor{faces:conflict.faces.clone(),ids:scope,vars:Vec::new(),active:Vec::new(),relation:None,factored:Some(Arc::new(piece.relation)),cache:BTreeMap::new()});}
          }
          Err(e)=>return Err(format!("{e}:P:{:?}",conflict.faces)),
        }
        // A factor may contribute one projected relation or many exact small
        // constraints. Reindex the unchanged CSP engine over their union.
        let mut all=BTreeSet::new();for f in factors.iter().chain(&additions){all.extend(&f.ids);}
        let ids:Vec<_>=all.into_iter().collect();
        let variables:Vec<_>=ids.iter().map(|&id|Variable{id,values:if id<state.base_q.len()*3{candidate_values(state.base_q[id/3][id%3])}else{(0..if aux_domains[&id]&0b100!=0{3}else{2}).map(|v|v as f64).collect()}}).collect();
        let initial_masks:Vec<u8>=ids.iter().map(|id|if *id<state.base_q.len()*3{(1u8<<variables[ids.binary_search(id).unwrap()].values.len())-1}else{aux_domains[id]}).collect();
        let index:BTreeMap<_,_>=ids.iter().enumerate().map(|(i,id)|(*id,i)).collect();
        for factor in factors.iter_mut().chain(additions.iter_mut()){factor.vars=factor.ids.iter().map(|id|index[id]).collect();factor.active=if let Some(relation)=&factor.relation{relation.active_positions.iter().map(|&position|factor.vars[position]).collect()}else{factor.vars.clone()};}
        factors.extend(additions);stats.factors=known.len();
        stats.max_active_variables=stats.max_active_variables.max(factors.iter().flat_map(|f|f.active.iter().copied()).collect::<BTreeSet<_>>().len());
        super::PILOT_PROGRESS[8].store(stats.max_active_variables.min(u32::MAX as usize) as u32,Ordering::Relaxed);
        super::PILOT_PROGRESS[9].store(stats.factors.min(u32::MAX as usize) as u32,Ordering::Relaxed);
        let mut domains=initial_masks;
        let components_before=components(&factors,&domains).len();let states_before=stats.states;let removals_before=stats.gac_removals;
        super::PILOT_PROGRESS[2].store(4,Ordering::Relaxed);
        let mut memo=BTreeSet::new();if !solve(&state,&mut factors,&variables,&mut domains,stats,&mut memo)?{return Err("KNOWN_CSP_UNSAT".into());}
        let changes=domains.iter().enumerate().filter(|(i,mask)|variables[*i].id<state.base_q.len()*3&&mask.trailing_zeros()!=0).count();
        stats.trace.push(format!("{{\"iteration\":{},\"validator\":\"CONFLICT\",{},\"gacRemovals\":{},\"components\":{},\"cspStates\":{},\"candidateChanges\":{}}}",iteration+1,relation_evidence,stats.gac_removals-removals_before,components_before,stats.states-states_before,changes));
        assign(&mut state,&variables,&domains);
    }
    Err("SEARCH_EXHAUSTED".into())
}

#[cfg(test)] mod tests {
    use super::*;
    #[test] fn auxiliary_registry_is_dense_collision_free_and_order_independent(){
        let large=[100_000_000usize,200_000_000usize];
        let small=[1usize,2usize];
        let base=13_362usize;
        let mut first=AuxRegistry::default();let mut scopes=Vec::<Factor>::new();
        let large_ids=first.register(&large,&[0b111,0b011,0b010],base,&mut scopes).unwrap();
        scopes.push(Factor{faces:large.to_vec(),ids:large_ids.clone(),vars:vec![],active:vec![],relation:None,factored:None,cache:BTreeMap::new()});
        let small_ids=first.register(&small,&[0b011,0b111],base,&mut scopes).unwrap();
        let mut reverse=AuxRegistry::default();let mut empty=[];
        assert_eq!(reverse.register(&small,&[0b011,0b111],base,&mut empty).unwrap(),small_ids);
        reverse.register(&large,&[0b111,0b011,0b010],base,&mut empty).unwrap();
        assert_eq!(first.ids,reverse.ids);
        assert_eq!(first.domains(),reverse.domains());
        assert_eq!(first.ids.values().copied().collect::<BTreeSet<_>>().len(),5);
        assert_eq!(first.ids.values().copied().collect::<Vec<_>>(),(base..base+5).collect::<Vec<_>>());
        assert_eq!(scopes[0].ids,(0..3).map(|i|reverse.ids[&(large[0],large[1],i)]).collect::<Vec<_>>());
        assert_eq!(first.register(&large,&[0b111,0b011,0b010],base,&mut scopes).unwrap(),scopes[0].ids);
        assert!(first.ids.values().all(|&id|u32::try_from(id).is_ok()));
        assert_eq!(first.register(&large,&[0b001],base,&mut scopes).unwrap_err(),"FACTORED_BUILD_EXHAUSTED:auxDomainMismatch");
    }
    #[test] fn auxiliary_registry_checks_wasm32_range_even_on_native(){
        let mut registry=AuxRegistry::default();let mut factors=[];
        assert_eq!(registry.register(&[0,1],&[0b011,0b011],u32::MAX as usize,&mut factors).unwrap_err(),"FACTORED_BUILD_EXHAUSTED:auxIdOverflow");
    }
    fn pair_state(p:Vec<[f64;3]>,pair:[[usize;3];2])->State{
        let q=p.clone();let original=pair.to_vec();let mut stars=vec![Vec::new();p.len()];for(fi,t)in original.iter().enumerate(){for &v in t{stars[v].push(fi);}}
        let bvh=Bvh::new(original.iter().map(|t|bounds(t,&q)).collect());
        State{p:p.iter().map(|v|v.map(dyadic)).collect(),base_q:q.clone(),q:q.clone(),ip:integers(&q),ip_scale:integer_scale(&q),original:original.clone(),faces:original.into_iter().map(Some).collect(),parent:(0..p.len()).collect(),groups:(0..p.len()).map(|i|vec![i]).collect(),stars,identity:vec![true;p.len()],normals:HashMap::new(),bvh,changed:BTreeSet::new(),affected:BTreeSet::new(),accepted:vec![],rejected:0,tol2:dyadic(1e-8),local_pairs:0,representatives:vec![]}
    }
    fn crossing_state()->State{
        pair_state(vec![[0.,0.,0.],[4.,0.,0.],[0.,4.,0.],[1.,1.,2.],[1.,1.,-2.],[3.,1.,0.]],[[0,1,2],[3,4,5]])
    }
    #[test]fn exact_pair_relation_matches_original_for_all_small_tuples(){
        let state=crossing_state();let ids=[3*3+2,4*3+2];let vars:Vec<_>=ids.iter().map(|&id|Variable{id,values:candidate_values(state.base_q[id/3][id%3])}).collect();
        let mut factor=Factor{faces:vec![0,1],ids:ids.to_vec(),vars:vec![0,1],active:vec![0,1],relation:None,factored:None,cache:BTreeMap::new()};let mut stats=Stats::default();
        for a in 0..3{for b in 0..3{let tuple=[a,b];let actual=factor_value(&state,&mut factor,&vars,&tuple,&mut stats).unwrap();let mut q=state.base_q.clone();q[3][2]=vars[0].values[a as usize];q[4][2]=vars[1].values[b as usize];assert_eq!(actual,!forbidden(&[0,1,2],&[3,4,5],&integers(&q)));}}
        assert_eq!(stats.relation_evaluations,9);
    }
    #[test]fn factor_graph_decomposes_without_cartesian_product(){let factors=vec![Factor{faces:vec![0],ids:vec![0,1],vars:vec![0,1],active:vec![0,1],relation:None,factored:None,cache:BTreeMap::new()},Factor{faces:vec![1],ids:vec![2,3],vars:vec![2,3],active:vec![2,3],relation:None,factored:None,cache:BTreeMap::new()}];assert_eq!(components(&factors,&[7,7,7,7]),vec![vec![0,1],vec![2,3]]);}
    #[test]fn compact_relation_equals_complete_dense_predicate_on_topologies(){
        let cases=vec![
            (pair_state(vec![[0.,0.,0.],[1.,0.,0.],[0.,1.,0.],[1.,0.,0.],[2.,0.,0.],[1.,1.,0.]],[[0,1,2],[3,4,5]]),vec![9,10]),
            (crossing_state(),vec![11,14]),
            (pair_state(vec![[0.,0.,0.],[1.,0.,0.],[0.,1.,0.],[0.,0.,0.],[2.,0.,0.],[0.,2.,0.]],[[0,1,2],[0,4,5]]),vec![12,15]),
            (pair_state(vec![[0.,0.,0.],[1.,0.,0.],[0.,1.,0.],[0.,0.,0.],[1.,0.,0.],[0.,-1.,0.]],[[0,1,2],[0,1,5]]),vec![17]),
            (pair_state(vec![[0.,0.,0.],[1.,0.,0.],[0.,1.,0.],[10.,0.,0.],[11.,0.,0.],[10.,1.,0.]],[[0,1,2],[3,4,5]]),vec![9,10]),
        ];
        let mut saw_nonconstant=false;let mut saw_constant_true=false;
        for(state,ids) in cases{
            let values:Vec<_>=ids.iter().map(|&id|candidate_values(state.base_q[id/3][id%3])).collect();
            let relation=compact_relation::construct(compact_relation::BuildInput{state:&state,faces:&[0,1],ids:&ids,values:&values}).unwrap();
            let mut true_count=0u64;
            for a in 0..values[0].len(){for b in 0..if values.len()>1{values[1].len()}else{1}{
                let tuple=if values.len()>1{vec![a as u8,b as u8]}else{vec![a as u8]};
                let mut q=state.base_q.clone();for (position,&id) in ids.iter().enumerate(){q[id/3][id%3]=values[position][tuple[position] as usize];}
                let dense=!forbidden(&state.original[0],&state.original[1],&integers(&q));
                assert_eq!(relation.contains(&tuple),dense,"ids={ids:?}, tuple={tuple:?}");
                true_count+=u64::from(dense);
            }}
            assert_eq!(relation.accepted,true_count);assert_eq!(relation.total,values.iter().map(|v|v.len() as u64).product());
            saw_nonconstant|=relation.constant().is_none();saw_constant_true|=relation.constant()==Some(true);
        }
        assert!(saw_nonconstant);assert!(saw_constant_true);
    }
    #[test]fn reclamation_preserves_complete_relation_and_canonical_hash(){
        let fixtures=vec![
            (pair_state(vec![[0.,0.,0.],[4.,0.,0.],[0.,4.,0.],[1.,1.,2.],[1.,1.,-2.],[2.5,1.,0.]],[[0,1,2],[3,4,5]]),vec![9,11,14]),
            (pair_state(vec![[0.,0.,0.],[2.,0.,0.],[0.,2.,0.],[1.,1.,1.],[-1.,1.,1.]],[[0,1,2],[0,3,4]]),vec![3,10,14]),
            (pair_state(vec![[0.,0.,0.],[2.,0.,0.],[0.,2.,0.],[0.,0.,2.]],[[0,1,2],[0,1,3]]),vec![5,11]),
            (pair_state(vec![[0.,0.,0.],[2.,0.,0.],[0.,2.,0.],[0.25,0.25,0.],[0.25,0.25,1.],[0.75,0.25,1.]],[[0,1,2],[3,4,5]]),vec![11,14]),
        ];
        let mut actually_reclaimed=false;
        let mut nonconstant_checked=false;
        for (state,ids) in fixtures{
            let values:Vec<_>=ids.iter().map(|&id|candidate_values(state.base_q[id/3][id%3])).collect();
            let input=compact_relation::BuildInput{state:&state,faces:&[0,1],ids:&ids,values:&values};
            let with=atom_compact::construct(input).unwrap();
            let without=atom_compact::construct_without_reclamation(input).unwrap();
            assert_eq!(with.total,without.total);
            assert_eq!(with.accepted,without.accepted);
            assert_eq!(with.active_positions,without.active_positions);
            assert_eq!(with.hash,without.hash);
            assert_eq!(with.nodes.len(),without.nodes.len());
            nonconstant_checked|=with.constant().is_none();
            for a in 0..values[0].len(){for b in 0..values[1].len(){for c in 0..if values.len()>2{values[2].len()}else{1}{
                let tuple=if values.len()>2{vec![a as u8,b as u8,c as u8]}else{vec![a as u8,b as u8]};
                assert_eq!(with.contains(&tuple),without.contains(&tuple));
                let mut q=state.base_q.clone();for(position,&id)in ids.iter().enumerate(){q[id/3][id%3]=values[position][tuple[position] as usize];}
                assert_eq!(with.contains(&tuple),!forbidden(&state.original[0],&state.original[1],&integers(&q)));
            }}}
            assert!(with.peak_live_nodes<=without.peak_live_nodes);
            assert_eq!(without.reclaimed_nodes,0);
            actually_reclaimed|=with.reclaimed_nodes>0;
            eprintln!("reclamation fixture: peak_live={} allocated={} reclaimed={} final={} no_reclaim_peak={}",with.peak_live_nodes,with.total_allocated_nodes,with.reclaimed_nodes,with.nodes.len(),without.peak_live_nodes);
            assert_eq!(with.nodes.len(),with.nodes.iter().filter(|n|matches!(n,compact_relation::Node::False|compact_relation::Node::True|compact_relation::Node::Branch{..})).count());
        }
        assert!(actually_reclaimed,"fixtures must exercise intermediate reclamation");
        assert!(nonconstant_checked,"fixtures must exercise a nonconstant final relation");
    }
}
