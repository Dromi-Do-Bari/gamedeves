// Shared by patrol, traffic and flight paint. No texture streaming mid-flight.
const surfaceUniforms={...climate,...artwork,
    sirenPos:{value:new T.Vector3()},sirenTint:{value:new T.Vector3()}
};
const lightingGLSL=`
uniform vec3 sirenPos,sirenTint;
vec3 patrolFlash(vec3 p,vec3 normal){
    vec3 ray=sirenPos-p;
    float d2=dot(ray,ray);
    return sirenTint*(.08+.8*max(0.,dot(normal,ray*inversesqrt(d2+.0001))))/(1.+.014*d2);
}
`;
