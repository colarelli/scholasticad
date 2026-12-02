//! Certified alternatives, not geometric repair. Cold unless the old local
//! path fails without a contraction. Topology and final validation are unchanged.
use super::*;

#[derive(Clone, Copy)]
pub(super) struct Limits { pub depth: usize, pub states: usize, pub attempts: usize }
pub(super) const LIMITS: Limits = Limits { depth: 16, states: 128, attempts: 1024 };
#[derive(Default)]
pub(super) struct Search { pub attempts: usize, pub states: usize, pub backtracks: usize, pub max_depth: usize, pub exhausted: bool, coordinated_json: Option<String> }
impl Search {
    pub fn json(&self)->String { self.coordinated_json.clone().unwrap_or_else(||format!("{{\"attempts\":{},\"states\":{},\"backtracks\":{},\"maxDepth\":{},\"exhausted\":{}}}",self.attempts,self.states,self.backtracks,self.max_depth,self.exhausted)) }
    pub(super) fn coordinated(stats:&CoordinatedSearch)->Self { Self{attempts:stats.attempts,states:stats.states,backtracks:stats.backtracks,max_depth:stats.max_changed_coordinates,exhausted:stats.exhausted,coordinated_json:Some(stats.json())} }
    pub(super) fn pilot(mut json:String)->Self {if json.ends_with('}') {json.pop();json.push_str(",\"status\":\"SAT_VALIDATED\"}");}Self{coordinated_json:Some(json),..Self::default()}}
}

// The pilot's work limits are intentionally unchanged in scale from 044. The
// algorithm changes its branching unit, not its resource allowance.
pub(super) const COORDINATED_LIMITS: CoordinatedLimits = CoordinatedLimits {
    max_changed_coordinates: 128,
    states: 100_000,
    attempts: 500_000,
    memo_entries: 100_000,
    active_variables: 2_048,
    active_constraints: 20_000,
};
#[derive(Clone, Copy)]
pub(super) struct CoordinatedLimits {
    pub max_changed_coordinates: usize,
    pub states: usize,
    pub attempts: usize,
    pub memo_entries: usize,
    pub active_variables: usize,
    pub active_constraints: usize,
}
#[derive(Default)]
pub(super) struct CoordinatedSearch {
    pub attempts: usize,
    pub states: usize,
    pub backtracks: usize,
    pub max_changed_coordinates: usize,
    pub max_conflict_support: usize,
    pub max_active_variables: usize,
    pub max_active_constraints: usize,
    pub potential_pairs: usize,
    pub pair_candidate_tests: usize,
    pub exact_pair_predicates: usize,
    pub exact_face_predicates: usize,
    pub conflict_checks: usize,
    pub repeated_states_avoided: usize,
    pub memo_entries: usize,
    pub iterative_bounds: usize,
    pub cardinality_cutoffs: usize,
    pub active_constraint_cutoffs: usize,
    pub exhausted: bool,
}
impl CoordinatedSearch {
    pub fn json(&self)->String { format!("{{\"mode\":\"conflict-directed-sparse-cardinality-v2\",\"attempts\":{},\"states\":{},\"backtracks\":{},\"maxChangedCoordinates\":{},\"maxConflictSupport\":{},\"maxActiveVariables\":{},\"maxActiveConstraints\":{},\"potentialPairs\":{},\"pairCandidateTests\":{},\"exactPairPredicates\":{},\"exactFacePredicates\":{},\"conflictChecks\":{},\"repeatedStatesAvoided\":{},\"memoEntries\":{},\"iterativeBounds\":{},\"cardinalityCutoffs\":{},\"activeConstraintCutoffs\":{},\"exhausted\":{}}}",self.attempts,self.states,self.backtracks,self.max_changed_coordinates,self.max_conflict_support,self.max_active_variables,self.max_active_constraints,self.potential_pairs,self.pair_candidate_tests,self.exact_pair_predicates,self.exact_face_predicates,self.conflict_checks,self.repeated_states_avoided,self.memo_entries,self.iterative_bounds,self.cardinality_cutoffs,self.active_constraint_cutoffs,self.exhausted) }
}
#[derive(Clone, Debug, Eq, PartialEq, Ord, PartialOrd)]
pub(super) struct Conflict { pub faces: Vec<usize>, pub support: Vec<(usize,usize)> }
impl Conflict {
    fn touches(&self, faces:&BTreeSet<usize>)->bool { self.faces.iter().any(|fi|faces.contains(fi)) }
}
#[derive(Default)]
pub(super) struct ConflictScan {
    pub violations: BTreeSet<Conflict>,
    pub pair_candidate_tests: usize,
    pub exact_pair_predicates: usize,
    pub exact_face_predicates: usize,
}
#[derive(Clone, Debug, Eq, PartialEq, Ord, PartialOrd)]
struct MemoKey { sparse_assignment: Vec<(usize,u8)>, remaining_changes: usize }

pub(super) fn conservative_pair_adjacency(state:&State)->Vec<Vec<usize>> {
    let mut adjacency=vec![Vec::new();state.original.len()];
    let _:Result<(),()>=state.bvh.pairs(|batch|{for &(a,b) in batch{adjacency[a].push(b);adjacency[b].push(a);}Ok(())});
    for neighbors in &mut adjacency { neighbors.sort_unstable();neighbors.dedup(); }
    adjacency
}
pub(super) fn conflict_from_faces(state:&State,mut faces:Vec<usize>)->Conflict {
    faces.sort_unstable();faces.dedup();
    let mut support=BTreeSet::new();
    for fi in &faces { if let Some(t)=state.original.get(*fi) { for vertex in t { for axis in 0..3 { support.insert((*vertex,axis)); } } } }
    Conflict{faces,support:support.into_iter().collect()}
}
/// Scan all exact constraints at the root, or exactly those that can change
/// when a vertex in `affected_faces` moves. Pair candidates come from the
/// pre-expanded nearest-position BVH; its padding covers every certified
/// adjacent representative, so a new conflict cannot appear outside it.
pub(super) fn scan_conflicts(state:&mut State,adjacency:&[Vec<usize>],affected_faces:Option<&BTreeSet<usize>>)->Result<ConflictScan,String> {
    if state.original.len()!=adjacency.len() || state.faces.len()!=state.original.len() { return Err("coordinated search topology mismatch".into()); }
    if state.faces.iter().any(Option::is_none) { return Err("coordinated search requires original face topology".into()); }
    if affected_faces.is_some_and(|active|active.iter().any(|fi|*fi>=adjacency.len())) { return Err("coordinated active face range".into()); }
    let mut scan=ConflictScan::default();
    let faces:Vec<usize>=affected_faces.map(|active|active.iter().copied().collect()).unwrap_or_else(||(0..state.original.len()).collect());
    for fi in faces {
        let t=state.original[fi];scan.exact_face_predicates+=1;
        if !state.good(fi,t) { scan.violations.insert(conflict_from_faces(state,vec![fi])); }
    }
    let mut pairs=BTreeSet::new();
    if let Some(active)=affected_faces {
        for &fi in active { for &fj in &adjacency[fi]{pairs.insert((fi.min(fj),fi.max(fj)));} }
    } else {
        for (fi,neighbors) in adjacency.iter().enumerate() { for &fj in neighbors { if fi<fj { pairs.insert((fi,fj)); } } }
    }
    let mut reported_pairs=0;let mut reported_exact=0;
    for (fi,fj) in pairs {
        scan.pair_candidate_tests+=1;
        if scan.pair_candidate_tests%4096==0 { super::PILOT_PROGRESS[2].fetch_add((scan.pair_candidate_tests-reported_pairs).min(u32::MAX as usize)as u32,Ordering::Relaxed);super::PILOT_PROGRESS[3].fetch_add((scan.exact_pair_predicates-reported_exact).min(u32::MAX as usize)as u32,Ordering::Relaxed);reported_pairs=scan.pair_candidate_tests;reported_exact=scan.exact_pair_predicates;let _=now(); }
        let a=state.original[fi];let b=state.original[fj];
        if separation(&a,&b,&state.q) { continue; }
        scan.exact_pair_predicates+=1;
        let nx=normal(&a,&state.ip);let ny=normal(&b,&state.ip);
        if forbidden_cached(&a,&b,&state.ip,&nx,&ny) { scan.violations.insert(conflict_from_faces(state,vec![fi,fj])); }
    }
    super::PILOT_PROGRESS[2].fetch_add((scan.pair_candidate_tests-reported_pairs).min(u32::MAX as usize)as u32,Ordering::Relaxed);super::PILOT_PROGRESS[3].fetch_add((scan.exact_pair_predicates-reported_exact).min(u32::MAX as usize)as u32,Ordering::Relaxed);
    Ok(scan)
}
/// A root call scans the complete conservative index. Descendants scan only
/// constraints incident to the changed face-star; the caller replaces those
/// entries in the maintained complete violated-constraint set. This is exact
/// because a coordinate move can affect only faces incident to its vertex.
pub(super) fn find_conflict(state:&mut State,adjacency:&[Vec<usize>],affected_faces:Option<&BTreeSet<usize>>)->Result<ConflictScan,String> {
    scan_conflicts(state,adjacency,affected_faces)
}

fn sparse_assignment(state:&State)->Vec<(usize,u8)> {
    let mut out=Vec::new();
    for (vertex,(current,nearest)) in state.q.iter().zip(&state.base_q).enumerate() {
        for axis in 0..3 { if current[axis]!=nearest[axis] { let side=if current[axis]==next(nearest[axis],false){1}else if current[axis]==next(nearest[axis],true){2}else{0};out.push((vertex*3+axis,side)); } }
    }
    out
}
fn changed_count(state:&State)->usize { sparse_assignment(state).len() }
fn record_scan(stats:&mut CoordinatedSearch,scan:&ConflictScan) {
    stats.pair_candidate_tests=stats.pair_candidate_tests.saturating_add(scan.pair_candidate_tests);
    stats.exact_pair_predicates=stats.exact_pair_predicates.saturating_add(scan.exact_pair_predicates);
    stats.exact_face_predicates=stats.exact_face_predicates.saturating_add(scan.exact_face_predicates);
}
fn record_active(stats:&mut CoordinatedSearch,violations:&BTreeSet<Conflict>) {
    stats.max_active_constraints=stats.max_active_constraints.max(violations.len());
    let variables:BTreeSet<_>=violations.iter().flat_map(|c|c.support.iter().map(|(v,a)|v*3+a)).collect();
    stats.max_active_variables=stats.max_active_variables.max(variables.len());
    super::PILOT_PROGRESS[8].store(stats.max_active_variables.min(u32::MAX as usize)as u32,Ordering::Relaxed);
    super::PILOT_PROGRESS[9].store(stats.max_active_constraints.min(u32::MAX as usize)as u32,Ordering::Relaxed);
}
fn refresh_representative(state:&mut State,vertex:usize) {
    state.representatives.retain(|(i,_)|*i!=vertex);
    if state.q[vertex]!=state.base_q[vertex] { state.representatives.push((vertex,state.q[vertex]));state.representatives.sort_by_key(|(i,_)|*i); }
}
fn set_representative_coordinate(state:&mut State,vertex:usize,axis:usize,value:f64) {
    let old_scale=state.ip_scale;state.q[vertex][axis]=value;let new_scale=integer_scale(&state.q);
    if new_scale<old_scale {let shift=(old_scale-new_scale)as usize;for coordinate in state.ip.iter_mut().flatten(){*coordinate=coordinate.clone()<<shift;}}
    else if new_scale>old_scale {let shift=(new_scale-old_scale)as usize;for coordinate in state.ip.iter_mut().flatten(){*coordinate=coordinate.clone()>>shift;}}
    state.ip_scale=new_scale;state.ip[vertex][axis]=integer_value(value,new_scale);
}

fn coordinated_visit<F>(state:&mut State,violations:&BTreeSet<Conflict>,visited:&mut BTreeSet<MemoKey>,stats:&mut CoordinatedSearch,limits:CoordinatedLimits,budget:usize,detect:&mut F)->Result<bool,String>
where F:FnMut(&mut State,Option<&BTreeSet<usize>>)->Result<ConflictScan,String> {
    if STAGE.swap(2,Ordering::Relaxed)!=2 { let _=now(); }
    stats.conflict_checks+=1;
    let changed=changed_count(state);stats.max_changed_coordinates=stats.max_changed_coordinates.max(changed);super::PILOT_PROGRESS[6].store(stats.max_changed_coordinates.min(u32::MAX as usize) as u32,Ordering::Relaxed);
    record_active(stats,violations);
    if violations.is_empty() { return Ok(true); }
    let active_variables=violations.iter().flat_map(|c|c.support.iter().map(|(v,a)|v*3+a)).collect::<BTreeSet<_>>().len();
    if violations.len()>limits.active_constraints||active_variables>limits.active_variables { stats.active_constraint_cutoffs+=1;stats.exhausted=true;return Ok(false); }
    let remaining=budget.saturating_sub(changed);
    let key=MemoKey{sparse_assignment:sparse_assignment(state),remaining_changes:remaining};
    if visited.contains(&key) { stats.repeated_states_avoided+=1;super::PILOT_PROGRESS[5].store(stats.repeated_states_avoided.min(u32::MAX as usize) as u32,Ordering::Relaxed);return Ok(false); }
    if stats.states>=limits.states||visited.len()>=limits.memo_entries { stats.exhausted=true;return Ok(false); }
    visited.insert(key);stats.memo_entries=visited.len();stats.states+=1;
    super::PILOT_PROGRESS[0].store(stats.states.min(u32::MAX as usize) as u32,Ordering::Relaxed);if stats.states%256==0{let _=now();}
    let conflict=violations.iter().next().unwrap().clone();
    stats.max_conflict_support=stats.max_conflict_support.max(conflict.support.len());super::PILOT_PROGRESS[7].store(stats.max_conflict_support.min(u32::MAX as usize) as u32,Ordering::Relaxed);
    let mut participation:HashMap<usize,usize>=HashMap::new();
    for row in violations { for &(vertex,axis) in &row.support { *participation.entry(vertex*3+axis).or_default()+=1; } }
    let mut variables=conflict.support.clone();
    variables.sort_by(|(av,aa),(bv,ba)|{
        let ai=av*3+aa;let bi=bv*3+ba;
        participation.get(&bi).copied().unwrap_or(0).cmp(&participation.get(&ai).copied().unwrap_or(0)).then(ai.cmp(&bi))
    });
    variables.dedup();
    let mut branches=Vec::new();let mut cardinality_pruned=false;
    for (vertex,axis) in variables {
        if vertex>=state.q.len()||axis>=3 { return Err("coordinated conflict support range".into()); }
        let nearest=state.base_q[vertex][axis];let down=next(nearest,false);let up=next(nearest,true);
        if !down.is_finite()||!up.is_finite()||dyadic(down)>state.p[vertex][axis]||dyadic(up)<state.p[vertex][axis] { continue; }
        let current=state.q[vertex][axis];
        let candidates=[nearest,down,up];
        for (rank,candidate) in candidates.into_iter().enumerate() {
            if !candidate.is_finite()||candidate==current||candidates[..rank].contains(&candidate) { continue; }
            let mut cost=changed;
            if current==nearest&&candidate!=nearest { cost+=1; }
            else if current!=nearest&&candidate==nearest { cost=cost.saturating_sub(1); }
            if cost>budget { cardinality_pruned=true;continue; }
            let value_rank=if candidate==nearest {0}else if candidate==down {1}else{2};
            branches.push((participation.get(&(vertex*3+axis)).copied().unwrap_or(0),vertex*3+axis,value_rank,vertex,axis,candidate));
        }
    }
    // Participation is an ordering heuristic only. No branch is dropped
    // because its intermediate assignment still contains a conflict.
    branches.sort_by(|a,b|b.0.cmp(&a.0).then(a.1.cmp(&b.1)).then(a.2.cmp(&b.2)));
    for (_,_,_,vertex,axis,candidate) in branches {
        if stats.attempts>=limits.attempts { stats.exhausted=true;return Ok(false); }
        stats.attempts+=1;
        super::PILOT_PROGRESS[1].store(stats.attempts.min(u32::MAX as usize) as u32,Ordering::Relaxed);
        let previous=state.q[vertex][axis];let previous_identity=state.identity[vertex];let previous_representatives=state.representatives.clone();
        set_representative_coordinate(state,vertex,axis,candidate);
        let target=state.q[vertex].map(dyadic);
        if dist(&state.p[vertex],&target)*R::from_integer(BigInt::from(4))>state.tol2 { set_representative_coordinate(state,vertex,axis,previous);continue; }
        state.identity[vertex]=(0..3).all(|k|state.p[vertex][k]==dyadic(state.q[vertex][k]));
        refresh_representative(state,vertex);
        let affected:BTreeSet<_>=state.stars[vertex].iter().copied().collect();
        let scan=detect(state,Some(&affected))?;record_scan(stats,&scan);
        let mut child=violations.clone();child.retain(|c|!c.touches(&affected));child.extend(scan.violations);record_active(stats,&child);
        let result=coordinated_visit(state,&child,visited,stats,limits,budget,detect);
        if result.as_ref().is_ok_and(|found|*found) { return Ok(true); }
        set_representative_coordinate(state,vertex,axis,previous);state.identity[vertex]=previous_identity;state.representatives=previous_representatives;
        stats.backtracks+=1;
        if let Err(error)=result { return Err(error); }
        if stats.exhausted { return Ok(false); }
    }
    if cardinality_pruned { stats.cardinality_cutoffs+=1; }
    Ok(false)
}

#[cfg(test)]mod tests {
    use super::*;
    fn thin_state()->State {
        let p=vec![[dyadic(0.),dyadic(0.),dyadic(0.)],[dyadic(1.),dyadic(1.),dyadic(0.)],[dyadic(2.),dyadic(2.)+R::new(BigInt::from(1),BigInt::from(1u64<<60)),dyadic(0.)],[dyadic(0.),dyadic(0.),dyadic(1.)]];
        let q:Vec<_>=p.iter().map(|p|p.clone().map(|r|r.to_f64().unwrap())).collect();
        let original=vec![[0,2,1],[0,1,3],[0,3,2],[1,2,3]];let mut stars=vec![vec![];4];for(fi,t)in original.iter().enumerate(){for i in t{stars[*i].push(fi);}}
        let bvh=Bvh::new(original.iter().map(|t|{let mut b=bounds(t,&q);for k in 0..3{b.lo[k]-=2e-4;b.hi[k]+=2e-4;}b}).collect());
        State{p,base_q:q.clone(),ip:integers(&q),ip_scale:integer_scale(&q),q,faces:original.iter().copied().map(Some).collect(),original,parent:(0..4).collect(),groups:(0..4).map(|i|vec![i]).collect(),stars,identity:vec![false;4],normals:HashMap::new(),bvh,changed:BTreeSet::new(),affected:BTreeSet::from([0]),accepted:vec![],rejected:0,tol2:R::new(BigInt::from(1),BigInt::from(100000000)),local_pairs:0,representatives:vec![]}
    }
    fn crossing_state()->State {
        let p=vec![
            [dyadic(0.),dyadic(0.),dyadic(0.)],[dyadic(4.),dyadic(0.),dyadic(0.)],[dyadic(0.),dyadic(4.),dyadic(0.)],
            [dyadic(1.),dyadic(1.),dyadic(2.)],[dyadic(1.),dyadic(1.),dyadic(-2.)],[dyadic(3.),dyadic(1.),dyadic(0.)],
        ];
        let q:Vec<_>=p.iter().map(|p|p.clone().map(|r|r.to_f64().unwrap())).collect();
        let original=vec![[0,1,2],[3,4,5]];let mut stars=vec![Vec::new();6];for(fi,t)in original.iter().enumerate(){for i in t{stars[*i].push(fi);}}
        let bvh=Bvh::new(original.iter().map(|t|{let mut b=bounds(t,&q);for k in 0..3{b.lo[k]-=2e-4;b.hi[k]+=2e-4;}b}).collect());
        State{p,base_q:q.clone(),ip:integers(&q),ip_scale:integer_scale(&q),q,faces:original.iter().copied().map(Some).collect(),original,parent:(0..6).collect(),groups:(0..6).map(|i|vec![i]).collect(),stars,identity:vec![true;6],normals:HashMap::new(),bvh,changed:BTreeSet::new(),affected:BTreeSet::new(),accepted:vec![],rejected:0,tol2:R::new(BigInt::from(1),BigInt::from(100000000)),local_pairs:0,representatives:vec![]}
    }
    #[test]fn bounded_exhaustion_is_distinct(){let mut stats=Search::default();let result=thin_state().extend(&mut stats,Limits{attempts:0,..LIMITS});assert!(matches!(result,Err(e)if e=="REPRESENTATIVE_SEARCH_EXHAUSTED"));assert!(stats.exhausted);assert_eq!(stats.attempts,0);}
    #[test]fn adjacent_choices_are_certified_and_topology_unchanged(){let source=thin_state();let original=source.original.clone();let p=source.p.clone();let mut stats=Search::default();let result=source.extend(&mut stats,LIMITS).unwrap();assert_eq!(result.faces,original.into_iter().map(Some).collect::<Vec<_>>());assert!(result.accepted.is_empty());assert!(!result.representatives.is_empty());for(i,q)in result.representatives{assert!(dist(&p[i],&q.map(dyadic))*R::from_integer(BigInt::from(4))<=result.tol2);}assert!(stats.attempts<=1024&&stats.states<=128&&stats.max_depth<=16);}
    #[test]fn candidate_order_is_stable(){let s=thin_state();let a=s.representatives_for(2);assert_eq!(a,s.representatives_for(2));let costs:Vec<_>=a.iter().map(|q|(0..3).filter(|k|q[*k]!=s.q[2][*k]).count()).collect();assert!(costs.windows(2).all(|w|w[0]<=w[1]));}
    #[test]fn unsupported_topology_does_not_enter_search(){let mut s=thin_state();s.accepted.push((0,1));let mut stats=Search::default();assert!(matches!(s.extend(&mut stats,LIMITS),Err(e)if e=="REPRESENTATIVE_NO_CERTIFIED_CANDIDATE"));assert_eq!(stats.attempts,0);}
    fn test_conflict(faces:Vec<usize>,support:Vec<(usize,usize)>)->Conflict { Conflict{faces,support} }
    fn scan_if(state:&State,predicate:impl Fn(&State)->bool,conflict:Conflict)->ConflictScan {
        let mut scan=ConflictScan::default();if predicate(state){scan.violations.insert(conflict);}scan
    }
    fn test_limits(max_changed_coordinates:usize)->CoordinatedLimits { CoordinatedLimits{max_changed_coordinates,states:20_000,attempts:100_000,memo_entries:20_000,active_variables:2_048,active_constraints:100} }
    #[test]fn conflict_directed_search_accepts_invalid_intermediate_prefix(){
        let source=thin_state();let down=next(source.base_q[0][0],false);let up=next(source.base_q[1][0],true);
        let invalid=|s:&State|s.q[0][0]!=down||s.q[1][0]!=up;
        let mut one=source.clone();one.q[0][0]=down;assert!(invalid(&one));one=source.clone();one.q[1][0]=up;assert!(invalid(&one));
        let c=test_conflict(vec![0,1],vec![(0,0),(1,0)]);
        let mut detect=|s:&mut State,_:Option<&BTreeSet<usize>>|Ok(scan_if(s,invalid,c.clone()));
        let mut stats=CoordinatedSearch::default();let solved=source.extend_coordinated(&mut stats,test_limits(2),&mut detect).unwrap();
        assert_eq!(solved.q[0][0],down);assert_eq!(solved.q[1][0],up);assert_eq!(changed_count(&solved),2);assert!(stats.max_changed_coordinates<=2);assert!(stats.iterative_bounds>=1);
    }
    #[test]fn nearest_and_one_change_sat_are_found_at_minimum_cardinality(){
        let source=thin_state();
        let mut nearest_detect=|_:&mut State,_:Option<&BTreeSet<usize>>|Ok(ConflictScan::default());
        let mut stats=CoordinatedSearch::default();let solved=source.clone().extend_coordinated(&mut stats,test_limits(2),&mut nearest_detect).unwrap();assert_eq!(changed_count(&solved),0);
        let desired=next(source.base_q[0][0],false);let invalid=|s:&State|s.q[0][0]!=desired;
        let c=test_conflict(vec![0],vec![(0,0)]);let mut detect=|s:&mut State,_:Option<&BTreeSet<usize>>|Ok(scan_if(s,invalid,c.clone()));
        let mut stats=CoordinatedSearch::default();let solved=source.extend_coordinated(&mut stats,test_limits(1),&mut detect).unwrap();assert_eq!(solved.q[0][0],desired);assert_eq!(changed_count(&solved),1);
    }
    #[test]fn misleading_visible_repair_does_not_prune_coordinated_solution(){
        let source=thin_state();let a=next(source.base_q[0][0],false);let b=next(source.base_q[1][0],true);let c=next(source.base_q[2][0],false);
        // c repairs the visible conflict alone but creates a dead-end conflict;
        // a+b is the minimum valid assignment. This models a 029-style local repair.
        let visible=test_conflict(vec![0,1],vec![(0,0),(1,0),(2,0)]);
        let dead_end=test_conflict(vec![0,2],vec![(0,0),(1,0),(2,0)]);
        let mut detect=|s:&mut State,_:Option<&BTreeSet<usize>>|{
            let mut scan=ConflictScan::default();
            if s.q[0][0]!=a && s.q[2][0]!=c {scan.violations.insert(visible.clone());}
            if s.q[2][0]==c && s.q[0][0]!=a {scan.violations.insert(dead_end.clone());}
            if s.q[0][0]==a && s.q[1][0]!=b {scan.violations.insert(test_conflict(vec![1],vec![(1,0)]));}
            Ok(scan)
        };
        let mut stats=CoordinatedSearch::default();let solved=source.extend_coordinated(&mut stats,test_limits(2),&mut detect).unwrap();
        assert_eq!(solved.q[0][0],a);assert_eq!(solved.q[1][0],b);assert_ne!(solved.q[2][0],c);assert_eq!(changed_count(&solved),2);
    }
    #[test]fn complete_small_bounded_unsat_is_not_budget_exhaustion(){
        let source=thin_state();let down=next(source.base_q[0][0],false);let up=next(source.base_q[0][0],true);
        // Only one scalar belongs to this exact synthetic constraint support.
        let c=test_conflict(vec![0],vec![(0,0)]);let mut detect=|s:&mut State,_:Option<&BTreeSet<usize>>|Ok(scan_if(s,|_|true,c.clone()));
        let mut limits=test_limits(1);limits.states=100;limits.attempts=100;limits.memo_entries=100;
        let mut stats=CoordinatedSearch::default();let result=source.extend_coordinated(&mut stats,limits,&mut detect);
        assert!(matches!(result,Err(e)if e.starts_with("REPRESENTATIVE_NO_CERTIFIED_CANDIDATE;")));assert!(!stats.exhausted);assert!(stats.states>=3);assert_ne!(down,up);
    }
    #[test]fn work_budget_exhaustion_is_explicit_and_not_unsat(){
        let source=thin_state();let c=test_conflict(vec![0],vec![(0,0)]);let mut detect=|_:&mut State,_:Option<&BTreeSet<usize>>|Ok(ConflictScan{violations:BTreeSet::from([c.clone()]),..ConflictScan::default()});
        let mut limits=test_limits(8);limits.states=1;
        let mut stats=CoordinatedSearch::default();let result=source.extend_coordinated(&mut stats,limits,&mut detect);
        assert!(matches!(result,Err(e)if e.starts_with("REPRESENTATIVE_SEARCH_EXHAUSTED;")));assert!(stats.exhausted);
    }
    #[test]fn memo_key_is_sparse_assignment_and_remaining_cardinality(){
        let source=thin_state();let a=next(source.base_q[0][0],false);let b=next(source.base_q[1][0],true);let invalid=|s:&State|s.q[0][0]!=a||s.q[1][0]!=b;
        let c=test_conflict(vec![0,1],vec![(0,0),(1,0)]);let mut detect=|s:&mut State,_:Option<&BTreeSet<usize>>|Ok(scan_if(s,invalid,c.clone()));
        let mut stats=CoordinatedSearch::default();let _=source.extend_coordinated(&mut stats,test_limits(3),&mut detect).unwrap();
        assert!(stats.repeated_states_avoided>0);assert!(stats.memo_entries<=stats.states);assert!(stats.states>0);
    }
    #[test]fn coordinated_witness_and_statistics_are_deterministic(){
        let run=||{let source=thin_state();let down=next(source.base_q[0][0],false);let up=next(source.base_q[1][0],true);let invalid=|s:&State|s.q[0][0]!=down||s.q[1][0]!=up;let c=test_conflict(vec![0,1],vec![(0,0),(1,0)]);let mut detect=|s:&mut State,_:Option<&BTreeSet<usize>>|Ok(scan_if(s,invalid,c.clone()));let mut stats=CoordinatedSearch::default();let result=source.extend_coordinated(&mut stats,test_limits(2),&mut detect).unwrap();(sparse_assignment(&result),stats.json())};
        assert_eq!(run(),run());
    }
    #[test]fn conservative_conflict_pairs_cover_every_adjacent_bbox_pair(){
        let mut state=thin_state();let adjacency=super::conservative_pair_adjacency(&state);
        for vertex in 0..state.q.len(){for axis in 0..3{for candidate in [next(state.base_q[vertex][axis],false),next(state.base_q[vertex][axis],true)]{
            state.q[vertex][axis]=candidate;
            let moved=Bvh::new(state.original.iter().map(|face|bounds(face,&state.q)).collect());let mut exact_pairs=BTreeSet::new();
            let _:Result<(),()>=moved.pairs(|batch|{exact_pairs.extend(batch.iter().copied());Ok(())});
            assert!(exact_pairs.iter().all(|(a,b)|adjacency[*a].binary_search(b).is_ok()));
            state.q[vertex][axis]=state.base_q[vertex][axis];
        }}}
    }
    #[test]fn incremental_violations_equal_fresh_global_scan_for_generated_adjacent_assignments(){
        let source=crossing_state();assert!(forbidden(&source.original[0],&source.original[1],&source.ip));let adjacency=conservative_pair_adjacency(&source);let mut root=source.clone();let initial=scan_conflicts(&mut root,&adjacency,None).unwrap().violations;assert!(initial.contains(&test_conflict(vec![0,1],(0..6).flat_map(|v|(0..3).map(move|a|(v,a))).collect())));
        let mut seed=0x7a31_2d5b_u64;
        for _ in 0..96 {
            let mut incremental=source.clone();let mut current=initial.clone();let mut touched=BTreeSet::new();
            for _step in 0..3 {
                seed=seed.wrapping_mul(6364136223846793005).wrapping_add(1);let vertex=(seed as usize)%incremental.q.len();let axis=((seed>>17)as usize)%3;let nearest=incremental.base_q[vertex][axis];
                seed=seed.wrapping_mul(6364136223846793005).wrapping_add(1);let candidate=if seed&1==0{next(nearest,false)}else{next(nearest,true)};
                if !candidate.is_finite(){continue;}incremental.q[vertex][axis]=candidate;incremental.identity[vertex]=(0..3).all(|k|incremental.p[vertex][k]==dyadic(incremental.q[vertex][k]));incremental.ip_scale=integer_scale(&incremental.q);incremental.ip=integers_at_scale(&incremental.q,incremental.ip_scale);refresh_representative(&mut incremental,vertex);
                let affected:BTreeSet<_>=incremental.stars[vertex].iter().copied().collect();touched.extend(affected.iter().copied());let update=scan_conflicts(&mut incremental,&adjacency,Some(&affected)).unwrap();current.retain(|c|!c.touches(&affected));current.extend(update.violations);
                let fresh=scan_conflicts(&mut incremental,&adjacency,None).unwrap().violations;assert_eq!(current,fresh);
            }
            let _=touched;
        }
    }
    #[test]fn production_conflict_probe_returns_an_exact_complete_support(){
        let mut state=crossing_state();let adjacency=conservative_pair_adjacency(&state);let found=find_conflict(&mut state,&adjacency,None).unwrap();
        let conflict=found.violations.iter().next().unwrap();assert_eq!(conflict.faces,vec![0,1]);assert_eq!(conflict.support.len(),18);assert_eq!(found.violations.len(),1);
    }
    #[test]fn incremental_dyadic_integer_patch_matches_full_exact_rebuild(){
        let mut state=thin_state();let mut seed=0x45a1_93c7_u64;
        for step in 0..512 {seed=seed.wrapping_mul(6364136223846793005).wrapping_add(1);let vertex=(seed as usize)%state.q.len();let axis=((seed>>21)as usize)%3;let nearest=state.base_q[vertex][axis];let candidate=if step%2==0{next(nearest,false)}else{next(nearest,true)};let previous=state.q[vertex][axis];set_representative_coordinate(&mut state,vertex,axis,candidate);assert_eq!(state.ip_scale,integer_scale(&state.q));assert_eq!(state.ip,integers(&state.q));set_representative_coordinate(&mut state,vertex,axis,previous);assert_eq!(state.ip_scale,integer_scale(&state.q));assert_eq!(state.ip,integers(&state.q));}
    }
}
impl State {
    fn representatives_for(&self, i: usize)->Vec<[f64;3]> {
        let nearest=self.p[i].clone().map(|r|r.to_f64().unwrap());
        // The exact source must be enclosed by the adjacent finite endpoints.
        // Every actual candidate is separately certified against the source below.
        if (0..3).any(|k| !next(nearest[k],false).is_finite() || !next(nearest[k],true).is_finite() || dyadic(next(nearest[k],false))>self.p[i][k] || dyadic(next(nearest[k],true))<self.p[i][k]) { return Vec::new(); }
        let mut out=Vec::new();
        for x in [next(nearest[0],false),nearest[0],next(nearest[0],true)] {
            for y in [next(nearest[1],false),nearest[1],next(nearest[1],true)] {
                for z in [next(nearest[2],false),nearest[2],next(nearest[2],true)] {
                    let q=[x,y,z]; if q!=self.q[i] { out.push(q); }
                }
            }
        }
        out.sort_by(|a,b| {
            let cost=|q:&[f64;3]|(0..3).filter(|k|q[*k]!=self.q[i][*k]).count();
            cost(a).cmp(&cost(b)).then_with(|| { for k in 0..3 { let c=a[k].total_cmp(&b[k]); if !c.is_eq(){return c;} } std::cmp::Ordering::Equal })
        }); out
    }
    fn representative(&mut self,i:usize,q:[f64;3])->bool {
        let target=q.map(dyadic);
        if self.groups[i].iter().any(|v|dist(&self.p[*v],&target)*R::from_integer(BigInt::from(4))>self.tol2){return false;}
        self.q[i]=q; self.ip=integers(&self.q); self.identity[i]=self.p[i]==target; self.representatives.push((i,q));
        let star=self.stars[i].clone();
        for fi in &star { let t=self.faces[*fi].unwrap(); if !self.good(*fi,t){return false;} }
        let mut near=Vec::new();
        for fi in &star { let t=self.faces[*fi].unwrap(); self.bvh.query(&bounds(&t,&self.q),&mut near);
            for fj in &near { if fi==fj{continue;} let Some(u)=self.faces[*fj] else{continue;}; if !self.good(*fj,u){continue;} self.local_pairs+=1; if forbidden(&t,&u,&self.ip){return false;} }
        }
        self.changed.extend(star); true
    }
    fn search(self,depth:usize,stats:&mut Search,visited:&mut BTreeSet<Vec<u64>>,limits:Limits)->Option<Self> {
        stats.max_depth=stats.max_depth.max(depth);
        let ids=self.affected.union(&self.changed).copied().collect(); let mut current=self;
        let error=match current.local_check(&ids){Ok(())=>return Some(current),Err(e)=>e};
        if depth>=limits.depth || stats.attempts>=limits.attempts || stats.states>=limits.states { stats.exhausted=true; return None; }
        let faces:Vec<usize>=if let Some(pair)=error.strip_prefix("local forbidden pair "){pair.split(',').map(|s|s.parse().unwrap()).collect()}else if let Some(face)=error.strip_prefix("invalid local face "){vec![face.parse().unwrap()]}else{return None;};
        let vertices:BTreeSet<_>=faces.iter().filter_map(|fi|current.faces[*fi]).flatten().collect();
        for i in vertices { for q in current.representatives_for(i) {
            if stats.attempts>=limits.attempts || stats.states>=limits.states {stats.exhausted=true;return None;}
            stats.attempts+=1; let mut trial=current.clone(); if !trial.representative(i,q){continue;}
            let signature=trial.q.iter().flatten().map(|x|canonical(*x)).collect(); if !visited.insert(signature){continue;}
            stats.states+=1; if let Some(result)=trial.search(depth+1,stats,visited,limits){return Some(result);} stats.backtracks+=1;
        }} None
    }
    pub(super) fn extend(self,stats:&mut Search,limits:Limits)->Result<Self,String> {
        // No contraction, hidden topology change or vertex compaction is admitted.
        if !self.accepted.is_empty() || self.faces.iter().copied().ne(self.original.iter().copied().map(Some)) || self.stars.iter().any(Vec::is_empty) {return Err("REPRESENTATIVE_NO_CERTIFIED_CANDIDATE".into());}
        self.search(0,stats,&mut BTreeSet::new(),limits).ok_or_else(||if stats.exhausted{"REPRESENTATIVE_SEARCH_EXHAUSTED"}else{"REPRESENTATIVE_NO_CERTIFIED_CANDIDATE"}.into())
    }
}

impl State {
    pub(super) fn extend_coordinated<F>(mut self,stats:&mut CoordinatedSearch,limits:CoordinatedLimits,mut detect:F)->Result<Self,String>
    where F:FnMut(&mut State,Option<&BTreeSet<usize>>)->Result<ConflictScan,String> {
        if !self.accepted.is_empty() || self.faces.iter().copied().ne(self.original.iter().copied().map(Some)) || self.stars.iter().any(Vec::is_empty) { return Err("REPRESENTATIVE_NO_CERTIFIED_CANDIDATE".into()); }
        STAGE.store(2,Ordering::Relaxed);
        let root=detect(&mut self,None)?;record_scan(stats,&root);let root_violations=root.violations;
        if root_violations.is_empty(){stats.states=1;stats.memo_entries=1;stats.max_changed_coordinates=0;return Ok(self);}
        let max_budget=limits.max_changed_coordinates.min(self.q.len().saturating_mul(3));
        let mut visited=BTreeSet::new();
        for budget in 0..=max_budget {
            stats.iterative_bounds+=1;
            if STAGE.swap(2,Ordering::Relaxed)!=2 { let _=now(); }
            let cutoffs_before=stats.cardinality_cutoffs;
            let found=coordinated_visit(&mut self,&root_violations,&mut visited,stats,limits,budget,&mut detect)?;
            if found{return Ok(self);}
            if stats.exhausted { break; }
            // A final cardinality cutoff means a candidate requiring more
            // changed coordinates was deliberately outside the bounded pilot.
            if budget==max_budget&&stats.cardinality_cutoffs>cutoffs_before { stats.exhausted=true; }
            if stats.exhausted { break; }
        }
        Err(format!("{};{}",if stats.exhausted{"REPRESENTATIVE_SEARCH_EXHAUSTED"}else{"REPRESENTATIVE_NO_CERTIFIED_CANDIDATE"},stats.json()))
    }
}
