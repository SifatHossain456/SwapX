const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  // Deploy Token A
  const Token = await hre.ethers.getContractFactory("SwapXToken");
  const tokenA = await Token.deploy("SwapX Token A", "SWXA", 18);
  await tokenA.waitForDeployment();
  const addrA = await tokenA.getAddress();
  console.log("TokenA:", addrA);

  // Deploy Token B
  const tokenB = await Token.deploy("SwapX Token B", "SWXB", 18);
  await tokenB.waitForDeployment();
  const addrB = await tokenB.getAddress();
  console.log("TokenB:", addrB);

  // Deploy Pool
  const Pool = await hre.ethers.getContractFactory("SwapXPool");
  const pool = await Pool.deploy(addrA, addrB);
  await pool.waitForDeployment();
  const addrPool = await pool.getAddress();
  console.log("SwapXPool:", addrPool);

  console.log("\n--- Paste into src/lib/contracts.ts ---");
  console.log(`export const TOKEN_A_ADDRESS = "${addrA}" as const;`);
  console.log(`export const TOKEN_B_ADDRESS = "${addrB}" as const;`);
  console.log(`export const POOL_ADDRESS = "${addrPool}" as const;`);
}

main().catch(e => { console.error(e); process.exit(1); });
