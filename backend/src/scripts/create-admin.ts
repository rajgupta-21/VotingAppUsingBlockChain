import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = "undefeatedcrplayer@gmail.com";
  const password = "Admin123!";
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN" },
    create: {
      email,
      passwordHash,
      displayName: "Admin",
      role: "ADMIN",
      isVerified: true
    },
  });

  console.log(`Admin user ${user.email} ensured with role ${user.role}`);
  console.log(`Default password is: ${password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
