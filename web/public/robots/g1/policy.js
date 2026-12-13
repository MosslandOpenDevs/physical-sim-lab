const hiddenSize = 64;
const inputSize = 47;
const actionSize = 12;

function affine(weights,bias,input,output) {
  for (let row=0;row<output.length;row++) {
    let sum = bias[row];
    for (let col=0;col<input.length;col++) sum += weights[row*input.length+col]*input[col];
    output[row] = sum;
  }
}
const sigmoid = value=>1/(1+Math.exp(-value));

export function createPolicy(binary) {
  const weights=new Float32Array(binary);
  let at=0;
  const take=count=>{const values=weights.subarray(at,at+count);at+=count;return values;};
  const wi=take(4*hiddenSize*inputSize), wh=take(4*hiddenSize**2);
  const bi=take(4*hiddenSize), bh=take(4*hiddenSize);
  const w1=take(32*hiddenSize), b1=take(32), w2=take(actionSize*32), b2=take(actionSize);
  if (at!==weights.length) throw new Error("Unexpected G1 policy weight count");
  const hidden=new Float32Array(hiddenSize), memory=new Float32Array(hiddenSize);
  const projected=new Float32Array(4*hiddenSize), recurrent=new Float32Array(4*hiddenSize);
  const middle=new Float32Array(32), output=new Float32Array(actionSize);
  return {
    reset(){hidden.fill(0);memory.fill(0);},
    act(observation) {
      affine(wi,bi,observation,projected);
      affine(wh,bh,hidden,recurrent);
      const gate=(index,col)=>projected[index*hiddenSize+col]+recurrent[index*hiddenSize+col];
      for(let i=0;i<hiddenSize;i++) {
        memory[i]=sigmoid(gate(1,i))*memory[i]+sigmoid(gate(0,i))*Math.tanh(gate(2,i));
        hidden[i]=sigmoid(gate(3,i))*Math.tanh(memory[i]);
      }
      affine(w1,b1,hidden,middle);
      for (let i=0;i<middle.length;i++) if(middle[i]<0) middle[i]=Math.expm1(middle[i]);
      affine(w2,b2,middle,output);
      return output;
    },
  };
}
