const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "ETH");

  const VotingFactory = await ethers.getContractFactory("DecentralizedVoting");
  const voting = await VotingFactory.deploy();
  await voting.waitForDeployment();

  const address = await voting.getAddress();
  console.log("DecentralizedVoting deployed to:", address);

  // Write deployment info for the backend
  const deploymentInfo = {
    address,
    network: hre.network.name,
    chainId: (await ethers.provider.getNetwork()).chainId.toString(),
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    abi: JSON.parse(
      fs.readFileSync(
        path.join(
          __dirname,
          "../artifacts/contracts/DecentralizedVoting.sol/DecentralizedVoting.json"
        )
      )
    ).abi,
  };

  const outDir = process.env.OUTPUT_BACKEND_DIR || path.join(__dirname, "../../backend/src/contracts");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "deployment.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );

  // Also copy ABI for frontend
  const frontendDir = process.env.OUTPUT_FRONTEND_DIR || path.join(__dirname, "../../frontend/src/lib/contracts");
  fs.mkdirSync(frontendDir, { recursive: true });
  fs.writeFileSync(
    path.join(frontendDir, "deployment.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log("Deployment info written to backend and frontend.");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
