import {P,clamp,init as initHorizontal,step as stepHorizontal} from './core.js';
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const V=Object.freeze({g:9.81,riderMass:60,heaveK:3900,heaveC:880,pitchI:95,pitchK:1050,pitchC:420,rollI:38,rollK:980,rollC:260,planingLift:.38,thrustArm:.023,lateralArm:.15,waveAmplitude:.065});
function waveAt(t,x,z,enabled){if(!enabled)return 0;let env=Math.sin(Math.PI*clamp((t-1)/5,0,1))**2;return V.waveAmplitude*env*Math.sin(.62*x+.42*z-3.2*t);}
function initPose(grade='GOOD',seed=701,scenario='turn',opts={}){const stationary=scenario==='rest'||scenario==='shift',hs=stationary||scenario==='wave'?'accel':scenario;let b=initHorizontal(grade,seed,hs);b.scenario=scenario;b.horizontalScenario=hs;if(stationary)b.u=0;if(scenario==='wave')b.u=22;return Object.assign(b,{y:scenario==='rest'?.12:0,vy:0,pitch:scenario==='rest'?.085:0,pitchRate:0,roll:scenario==='rest'?-.13:0,rollRate:0,planing:0,cgFore:0,cgSide:0,trim:clamp(Number(opts.trim)||0,-.15,.15),lean:clamp(Number(opts.lean)||0,-.20,.20),wave:0,waterSupport:0,dynamicLift:0,pitchMoment:0,rollMoment:0,peakY:0,minY:0,peakPitch:0,peakRoll:0,poseErrors:0,poseEnabled:opts.pose!==false});}
function poseStep(b,dt=1/60){if(b.done)return;const stationary=b.scenario==='rest'||b.scenario==='shift';
if(stationary){b.t+=dt;b.force={thrust:0,drag:0,side:0,steerForce:0,moment:0};b.done=b.t>=8;}
else{let sc=b.scenario;b.scenario=b.horizontalScenario;stepHorizontal(b,dt);b.scenario=sc;}
if(!b.poseEnabled)return;
const speed=Math.hypot(b.u,b.v),targetPlan=smooth(5,19,speed);b.planing+=(targetPlan-b.planing)*(1-Math.exp(-dt*4));
const waveOn=b.scenario==='wave',h=waveAt(b.t,b.x,b.z,waveOn),eps=.01,dx=(waveAt(b.t,b.x+eps,b.z,waveOn)-waveAt(b.t,b.x-eps,b.z,waveOn))/(2*eps),dz=(waveAt(b.t,b.x,b.z+eps,waveOn)-waveAt(b.t,b.x,b.z-eps,waveOn))/(2*eps),dh=clamp((h-b.wave)/Math.max(dt,1e-6),-1.3,1.3);b.wave=h;
const fx=Math.cos(b.yaw),fz=Math.sin(b.yaw),foreSlope=dx*fx+dz*fz,sideSlope=-dx*fz+dz*fx;
const maneuver=smooth(.85,1.2,b.t)*(1-smooth(4,4.4,b.t)),quality=b.grade==='PERFECT'?1:b.grade==='GOOD'?.78:.48;
let foreTarget=stationary?(b.scenario==='shift'?.115*maneuver:0):.055*(1-b.throttle)*b.planing-.033*b.throttle;
let sideTarget=stationary?(b.scenario==='shift'?-.16*maneuver:0):clamp(b.steer*.19*quality,-.16,.16);
foreTarget=clamp(foreTarget+b.trim,-.19,.19);sideTarget=clamp(sideTarget+b.lean,-.24,.24);
b.cgFore+=(foreTarget-b.cgFore)*(1-Math.exp(-dt*5));b.cgSide+=(sideTarget-b.cgSide)*(1-Math.exp(-dt*5));
const weight=P.mass*V.g,bottomSupport=clamp(weight+V.heaveK*(h-b.y)-V.heaveC*(b.vy-dh),0,weight*3.2),lift=weight*V.planingLift*b.planing;
b.waterSupport=bottomSupport;b.dynamicLift=lift;let ay=(bottomSupport+lift-weight)/P.mass;
b.vy+=ay*dt;b.y+=b.vy*dt;
let pitchM=b.force.thrust*V.thrustArm-V.riderMass*V.g*b.cgFore+V.pitchK*(foreSlope-b.pitch)-V.pitchC*b.pitchRate+22*b.planing;
let lateral=b.force.side+b.force.steerForce,rollM=-lateral*V.lateralArm+V.riderMass*V.g*b.cgSide+V.rollK*(-sideSlope-b.roll)-V.rollC*b.rollRate;
b.pitchMoment=pitchM;b.rollMoment=rollM;b.pitchRate+=pitchM/V.pitchI*dt;b.rollRate+=rollM/V.rollI*dt;b.pitch+=b.pitchRate*dt;b.roll+=b.rollRate*dt;
b.peakY=Math.max(b.peakY,b.y-h);b.minY=Math.min(b.minY,b.y-h);b.peakPitch=Math.max(b.peakPitch,Math.abs(b.pitch));b.peakRoll=Math.max(b.peakRoll,Math.abs(b.roll));
if(![b.y,b.vy,b.pitch,b.pitchRate,b.roll,b.rollRate,b.planing].every(Number.isFinite)||Math.abs(b.y-h)>.32||Math.abs(b.pitch)>.32||Math.abs(b.roll)>.40)b.poseErrors++;
}
function runPose(g,seed,sc,dt,opts){let b=initPose(g,seed,sc,opts);while(!b.done)poseStep(b,dt);return b;}

export {V,waveAt,initPose,poseStep,runPose};
