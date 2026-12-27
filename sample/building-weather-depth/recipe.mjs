// Original native weather authoring, specifically for the visible source roof and
// known ledges of Hearthstone workshop. This is not a general weather generator.
export const sourceId='b004bb3c-bbc'
export const palette={
 deep:'#65858f',shade:'#88a8af',mid:'#b1cbd0',light:'#d5e3e2',lit:'#f0f1e6',
 ground:'#a6bdc3',groundDeep:'#829fa8',contact:'#536b73'
}
const P=(c,points)=>({kind:'polygon',filled:true,color:palette[c],points})
const L=(c,points)=>({kind:'pencil',size:1,color:palette[c],points})
export const layers=[
 {name:'Snow · foundation pockets and contact shade',index:1,strokes:[
  // Upward ground, irregular pockets at side/front; leave door path open.
  P('contact',[[10,81],[16,78],[23,80],[29,82],[30,85],[24,88],[18,87],[13,88],[10,85]]),
  P('groundDeep',[[11,81],[17,80],[24,81],[28,83],[28,85],[24,87],[19,86],[14,87],[11,85]]),
  P('mid',[[11,82],[16,81],[19,82],[23,82],[25,84],[23,86],[18,85],[14,86],[11,85]]),
  P('light',[[12,83],[16,82],[19,83],[22,83],[23,84],[19,85],[17,84],[13,85]]),
  P('contact',[[54,82],[61,79],[68,78],[74,74],[80,74],[84,76],[87,79],[83,84],[77,87],[68,87],[62,88],[56,87]]),
  P('groundDeep',[[55,83],[62,80],[69,79],[75,76],[81,76],[85,78],[83,82],[78,85],[70,86],[66,85],[61,87],[56,86]]),
  P('mid',[[56,84],[61,82],[66,81],[71,80],[76,78],[81,78],[84,79],[81,82],[78,84],[73,84],[69,86],[65,84],[61,86],[57,86]]),
  P('light',[[57,84],[62,83],[65,82],[69,83],[74,81],[78,80],[81,80],[79,82],[75,83],[72,83],[69,85],[65,84],[62,85],[59,85]]),
  // Small detached snow clumps only within the existing contact-ground zone.
  L('mid',[[16,88],[19,88]]),L('light',[[79,87],[82,86]]),L('groundDeep',[[58,88],[61,88]])
 ]},
 {name:'Snow · two roof planes and overhang',index:5,strokes:[
  // Main right-facing slope receives cooler shading; its warm lower eave
  // remains exposed. Uneven lower snow edge is shaped rather than recolored.
  P('deep',[[41,16],[61,6],[64,9],[68,15],[75,22],[81,29],[85,34],[82,35],[79,34],[77,37],[73,38],[70,40],[67,43],[64,42],[60,38],[57,35],[53,31],[50,28],[46,24],[42,20]]),
  P('shade',[[41,16],[61,7],[63,8],[70,17],[77,24],[82,30],[85,33],[81,34],[78,35],[74,36],[70,38],[67,40],[64,39],[60,35],[57,32],[52,27],[47,22],[43,19]]),
  P('mid',[[42,16],[49,12],[57,9],[61,7],[64,10],[70,17],[74,22],[79,27],[81,31],[76,31],[73,33],[70,33],[67,36],[63,36],[58,31],[54,28],[51,25],[47,21]]),
  // Two joined accumulation lobes with a shallow midtone saddle; snow follows
  // the plane but has its own rounded volume, not an even painted sheet.
  P('light',[[42,16],[50,12],[58,9],[61,7],[63,9],[65,12],[64,15],[61,17],[59,19],[55,19],[51,22],[47,20],[44,17]]),
  P('light',[[54,23],[57,21],[61,20],[64,18],[67,17],[70,18],[72,21],[76,23],[75,25],[71,25],[67,28],[64,28],[60,30],[57,27]]),
  P('lit',[[43,16],[50,12],[57,9],[61,7],[63,9],[59,12],[56,12],[52,14],[49,14],[46,17]]),
  // A slight snow ridge above the structural ridge (1px seasonal silhouette).
  P('shade',[[59,5],[60,3],[62,3],[63,5],[62,6],[60,6]]),
  L('light',[[59,5],[61,4],[62,4]]),L('lit',[[60,3],[61,3]]),
  // Separate pockets near the lower tile slope; warmer shingle breaks remain.
  P('deep',[[69,40],[72,39],[75,39],[76,41],[73,43],[70,43],[68,42]]),
  P('mid',[[70,40],[73,40],[74,41],[72,42],[69,42]]),
  L('light',[[70,40],[72,40]]),
  P('shade',[[80,34],[83,33],[85,34],[84,36],[81,37],[79,36]]),
  L('mid',[[81,35],[83,34]]),
  // Narrow left roof plane catches the upper-left sky light. Ridge and eave
  // are visible as distinct thickness, not a flat white triangle.
  P('deep',[[38,16],[41,16],[40,20],[34,26],[29,32],[24,37],[19,42],[15,46],[12,45],[16,40],[22,33],[27,27],[32,22],[35,18]]),
  P('mid',[[38,16],[41,17],[38,21],[33,26],[28,31],[24,36],[19,41],[15,44],[12,43],[17,38],[23,32],[28,26],[33,20]]),
  P('light',[[38,16],[40,17],[35,22],[30,27],[25,33],[20,38],[15,43],[13,43],[18,37],[23,31],[29,25],[34,19]]),
  L('lit',[[37,17],[34,20],[30,24]]),L('lit',[[24,32],[22,34],[19,36]]),
  // Tiny lower-lip accumulation, not giant icicle strips.
  P('shade',[[12,43],[15,43],[16,44],[15,46],[13,46],[11,45]]),
  L('light',[[12,43],[14,43],[15,44]]),
  // Rounded thick eave pocket: cool undercut remains distinct from bright top.
  P('deep',[[63,42],[65,41],[68,41],[70,42],[72,42],[73,44],[71,46],[68,47],[65,46],[63,44]]),
  P('mid',[[64,42],[67,41],[69,42],[71,42],[72,43],[70,44],[68,45],[65,44],[64,43]]),
  L('light',[[65,42],[68,42],[70,43]])
 ]},
 {name:'Snow · chimney lee contact shading',index:6,strokes:[
  // Separate editable light-specific shade on the snow, under masonry;
  // original chimney layer higher in stack occludes the near edge.
  P('shade',[[74,26],[78,25],[80,28],[82,30],[81,32],[78,32],[76,30],[73,29]]),
  P('deep',[[72,26],[76,25],[78,26],[80,28],[78,29],[76,28],[73,28]]),
  L('mid',[[77,30],[79,31],[81,31]])
 ]},
 {name:'Snow · exposed sill and steps',index:8,strokes:[
  // Only the upward-facing masonry sills, step shoulders and planter top;
  // doorway clearance and glass surfaces remain unchanged.
  P('deep',[[19,64],[21,63],[25,63],[28,64],[31,63],[32,64],[32,65],[19,65]]),
  L('light',[[20,64],[23,63],[25,64],[28,64],[31,63]]),
  L('mid',[[20,65],[23,65],[26,65],[29,65]]),
  P('shade',[[71,61],[74,59],[76,58],[78,57],[79,58],[76,60],[74,61],[71,62]]),
  L('light',[[71,61],[74,60],[77,58],[78,58]]),
  P('deep',[[31,82],[33,81],[35,82],[36,83],[35,84],[31,84]]),
  L('light',[[31,82],[33,82],[35,83]]),
  P('shade',[[50,82],[52,81],[53,82],[53,84],[50,84]]),
  L('light',[[50,82],[52,82]]),
  // A thin top-facing frost pocket on the existing foliage, not on the pot wall.
  P('deep',[[19,68],[21,69],[22,68],[24,69],[25,68],[27,69],[28,70],[25,71],[22,70],[20,71]]),
  L('mid',[[20,68],[22,69],[24,69],[26,69]])
 ]},
 {name:'Snow · chimney crown',index:10,strokes:[
  // The source has a visible solid masonry crown, no inferred hidden outlet.
  // Put sparse snow only on its exposed top rim, leave the center intact.
  P('shade',[[65,8],[67,7],[70,5],[72,5],[73,6],[71,7],[68,9],[66,9]]),
  P('light',[[66,8],[68,7],[70,6],[72,5],[73,6],[71,7],[68,8]]),
  L('lit',[[68,7],[70,6],[72,5]]),
  P('mid',[[75,6],[77,7],[78,8],[77,9],[75,8],[74,7]]),
  L('light',[[75,6],[77,7]])
 ]}
]
