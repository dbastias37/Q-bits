/* Exact SAT for the cube, pyramid, tetrahedron and connector colliders.
 * Room for the largest immutable material hull; JS falls back for other
 * shapes. Two inputs are copied into per-world scratch for a single call.
 * Keep operation order equal to Cannon. In particular its projection moves
 * the world origin to the local frame and subtracts the resulting dot. */
typedef struct { double x, y, z; } SatVec;
typedef struct {
    double inverse[4];
    SatVec origin, position, half;
    double vertex_count, axis_count, edge_count;
    SatVec vertices[9], axes[9], edges[7], normals[9];
    double constants[9];
} SatHull;
_Static_assert(sizeof(SatHull) == 127 * sizeof(double), "JS contact hull layout");

static inline double sat_dot(SatVec a, SatVec b) {
    return a.x*b.x+a.y*b.y+a.z*b.z;
}
static inline SatVec sat_rotate(const double *q, SatVec v) {
    double x=q[0], y=q[1], z=q[2], w=q[3];
    double ix=w*v.x+y*v.z-z*v.y, iy=w*v.y+z*v.x-x*v.z;
    double iz=w*v.z+x*v.y-y*v.x, iw=-x*v.x-y*v.y-z*v.z;
    return (SatVec){ix*w+iw*-x+iy*-z-iz*-y,
                    iy*w+iw*-y+iz*-x-ix*-z,
                    iz*w+iw*-z+ix*-y-iy*-x};
}
typedef struct { double low, high; } SatInterval;
static inline SatInterval sat_interval(const SatHull *h, SatVec axis) {
    SatVec dir=sat_rotate(h->inverse,axis);
    double low, high, offset=sat_dot(h->origin,dir);
    if(h->half.x>0){
        high=__builtin_fabs(dir.x)*h->half.x+__builtin_fabs(dir.y)*h->half.y+__builtin_fabs(dir.z)*h->half.z;
        low=-high;
    }else{
        low=high=sat_dot(h->vertices[0],dir);
        int count=(int)h->vertex_count;
        for(int i=1;i<count;i++){
            double next=sat_dot(h->vertices[i],dir);
            if(next<low)low=next;else if(next>high)high=next;
        }
    }
    return (SatInterval){low-offset,high-offset};
}
static inline int sat_overlap(const SatHull *a,const SatHull *b,SatVec axis,double *best,SatVec *winner) {
    SatInterval pa=sat_interval(a,axis),pb=sat_interval(b,axis);
    if(pa.low>pb.high||pb.low>pa.high)return 0;
    double left=pa.high-pb.low,right=pb.high-pa.low,depth=right>left?left:right;
    if(depth<*best){*best=depth;*winner=axis;}
    return 1;
}
int material_sat(const SatHull *a,const SatHull *b,SatVec *winner) {
    double best=__DBL_MAX__;
    for(int i=0;i<(int)a->axis_count;i++)if(!sat_overlap(a,b,a->axes[i],&best,winner))return 0;
    for(int i=0;i<(int)b->axis_count;i++)if(!sat_overlap(a,b,b->axes[i],&best,winner))return 0;
    for(int i=0;i<(int)a->edge_count;i++)for(int j=0;j<(int)b->edge_count;j++){
        SatVec x=a->edges[i],y=b->edges[j],v={x.y*y.z-x.z*y.y,x.z*y.x-x.x*y.z,x.x*y.y-x.y*y.x};
        if(__builtin_fabs(v.x)<=1e-6&&__builtin_fabs(v.y)<=1e-6&&__builtin_fabs(v.z)<=1e-6)continue;
        double scale=1/__builtin_sqrt(sat_dot(v,v));
        v.x*=scale;v.y*=scale;v.z*=scale;
        if(!sat_overlap(a,b,v,&best,winner))return 0;
    }
    SatVec delta={b->position.x-a->position.x,b->position.y-a->position.y,b->position.z-a->position.z};
    if(sat_dot(delta,*winner)>0){winner->x=-winner->x;winner->y=-winner->y;winner->z=-winner->z;}
    return 1;
}

/* Clip the incident face in Cannon's ordering. Local topology is written
 * once for each of the four material profiles. Plane offsets and rotated face
 * normals remain per hull, including boxes of different sizes. */
typedef struct {
    unsigned char count, corners[9], vertices[9][4], neighbours[9][4];
} SatFaces;
typedef struct { SatVec normal; struct { SatVec point; double depth; } hits[16]; } SatContacts;
_Static_assert(sizeof(SatFaces)==82,"JS face layout");
int material_clip(const SatHull *a,const SatFaces *af,const SatHull *b,const SatFaces *bf,
                  SatVec *axis,double min_depth,double max_depth,SatContacts *out) {
    int reference=0,incident=0;
    double best_a=__DBL_MAX__,best_b=-__DBL_MAX__;
    for(int i=0;i<af->count;i++){
        double d=sat_dot(a->normals[i],*axis);
        if(d<best_a){reference=i;best_a=d;}
    }
    for(int i=0;i<bf->count;i++){
        double d=sat_dot(b->normals[i],*axis);
        if(d>best_b){incident=i;best_b=d;}
    }
    SatVec buffers[2][16];
    SatVec *points=buffers[0],*clipped=buffers[1];
    int count=bf->corners[incident];
    double rotation[4]={b->inverse[0],b->inverse[1],b->inverse[2],-b->inverse[3]};
    for(int i=0;i<count;i++){
        SatVec v=sat_rotate(rotation,b->vertices[bf->vertices[incident][i]]);
        points[i]=(SatVec){v.x+b->position.x,v.y+b->position.y,v.z+b->position.z};
    }
    for(int e=0;e<af->corners[reference];e++){
        if(count<2)return 0;
        int side=af->neighbours[reference][e],written=0;
        SatVec normal=a->normals[side],prev=points[count-1];
        double plane=a->constants[side]-sat_dot(normal,a->position);
        double prev_d=sat_dot(normal,prev)+plane;
        for(int i=0;i<count;i++){
            SatVec next=points[i];
            double next_d=sat_dot(normal,next)+plane;
            if((prev_d<0)!=(next_d<0)){
                double t=prev_d/(prev_d-next_d);
                clipped[written++]=(SatVec){prev.x+(next.x-prev.x)*t,prev.y+(next.y-prev.y)*t,prev.z+(next.z-prev.z)*t};
            }
            if(next_d<0)clipped[written++]=next;
            prev=next;prev_d=next_d;
        }
        SatVec *swap=points;points=clipped;clipped=swap;count=written;
    }
    out->normal=a->normals[reference];
    double constant=a->constants[reference]-sat_dot(out->normal,a->position);
    int written=0;
    for(int i=0;i<count;i++){
        double depth=sat_dot(out->normal,points[i])+constant;
        if(min_depth>=depth)depth=min_depth;
        if(depth<=max_depth&&depth<=0){out->hits[written].point=points[i];out->hits[written++].depth=depth;}
    }
    return written;
}
