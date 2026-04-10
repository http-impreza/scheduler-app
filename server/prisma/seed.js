import { prisma } from "./client.js";

async function main() {
  const roles = [
    "Aide",
    "Med Tech",
    "Security",
    "RCC",
    "LPN",
    "Wellness Director",
    "Med Records",
    "Exec Director",
    "MHT"
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { name: role },
      update: {},
      create: { name: role },
    });
  }

  const shifts = [
    { name: "AM", startTime: "06:00", endTime: "14:00" },
    { name: "PM", startTime: "14:00", endTime: "22:00" },
    { name: "NOC", startTime: "22:00", endTime: "06:00" },
  ];

  for (const shift of shifts) {
    await prisma.shift.upsert({
      where: { name: shift.name },
      update: {},
      create: shift,
    });
  }

  const employees = [
    { name: "Lydia L", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Jorge B", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Joseph K", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Simon K", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Anne K", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Rachel K", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Elvis M", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Maureen M", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Yviona N", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Charles O", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Candice R", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Gloria R", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Victor D", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Ruth W", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },
    { name: "Lawi", primaryPosition: "CNA", roles: [{ name: "Aide", priority: 3 }] },

    {
      name: "Zilpha O",
      primaryPosition: "CNA",
      roles: [
        { name: "Aide", priority: 3 },
        { name: "Med Tech", priority: 1 }
      ]
    },
    {
      name: "Catherine B",
      primaryPosition: "Med Tech",
      roles: [
        { name: "Med Tech", priority: 2 },
        { name: "Aide", priority: 1 }
      ]
    },
    {
      name: "Salome N",
      primaryPosition: "Med Tech",
      roles: [
        { name: "Med Tech", priority: 3 },
        { name: "Aide", priority: 1 }
      ]
    },
    {
      name: "Estela O",
      primaryPosition: "RCC",
      roles: [
        { name: "RCC", priority: 2 },
        { name: "Med Tech", priority: 2 },
        { name: "Aide", priority: 1 }
      ]
    },
    {
      name: "Roger O",
      primaryPosition: "Med Tech",
      roles: [
        { name: "Med Tech", priority: 3 },
        { name: "Aide", priority: 1 }
      ]
    },
    {
      name: "Alejandra O",
      primaryPosition: "RCC",
      roles: [
        { name: "RCC", priority: 3 },
        { name: "Med Tech", priority: 3 },
        { name: "Aide", priority: 1 }
      ]
    },
    {
      name: "Luis S",
      primaryPosition: "RCC",
      roles: [
        { name: "RCC", priority: 3 },
        { name: "Med Tech", priority: 3 },
        { name: "Aide", priority: 1 }
      ]
    },
    {
      name: "Nathan TR",
      primaryPosition: "RCC",
      roles: [
        { name: "RCC", priority: 3 },
        { name: "Med Tech", priority: 3 },
        { name: "Aide", priority: 1 }
      ]
    },
    {
      name: "Megan TR",
      primaryPosition: "Med Tech",
      roles: [
        { name: "Med Tech", priority: 2 },
        { name: "Aide", priority: 2 }
      ]
    },
    {
      name: "Silvester M",
      primaryPosition: "Security",
      roles: [
        { name: "Security", priority: 3 },
        { name: "Aide", priority: 1 }
      ]
    },
    {
      name: "Lucas M",
      primaryPosition: "Security",
      roles: [
        { name: "Security", priority: 3 },
        { name: "Med Tech", priority: 2 },
        { name: "Aide", priority: 1 }
      ]
    },
    {
      name: "Hugo SR S",
      primaryPosition: "Security",
      roles: [
        { name: "Security", priority: 3 }
      ]
    },
    {
      name: "Chris B",
      primaryPosition: "Exec Director",
      roles: [
        { name: "Exec Director", priority: 3 }
      ]
    },
    {
      name: "Jennifer M",
      primaryPosition: "Med Records",
      roles: [
        { name: "Med Records", priority: 3 },
        { name: "Aide", priority: 1 },
        { name: "Med Tech", priority: 1 },
        { name: "RCC", priority: 1 }
      ]
    },
    {
      name: "Gladys M",
      primaryPosition: "LPN",
      roles: [
        { name: "LPN", priority: 3 },
        { name: "Aide", priority: 1 },
        { name: "Med Tech", priority: 1 },
        { name: "RCC", priority: 1 }
      ]
    },
    {
      name: "Faviola O",
      primaryPosition: "Wellness Director",
      roles: [
        { name: "Wellness Director", priority: 3 },
        { name: "Aide", priority: 1 },
        { name: "Med Tech", priority: 1 },
        { name: "RCC", priority: 1 }
      ]
    },
    {
      name: "Kyla W",
      primaryPosition: "MHT",
      roles: [
        { name: "MHT", priority: 3 }
      ]
    }
  ];

  for (const emp of employees) {
    const createdEmployee = await prisma.employee.upsert({
      where: { name: emp.name },
      update: {
        primaryPosition: emp.primaryPosition,
      },
      create: { name: emp.name, primaryPosition: emp.primaryPosition },
    });

    for (const roleData of emp.roles) {
      const role = await prisma.role.findUnique({
        where: { name: roleData.name },
      });

      await prisma.employeeRole.upsert({
        where: {
          employeeId_roleId: {
            employeeId: createdEmployee.id,
            roleId: role.id,
          },
        },
        update: {
          priority: roleData.priority,
        },
        create: {
          employeeId: createdEmployee.id,
          roleId: role.id,
          priority: roleData.priority,
        },
      });
    }
  }

  const requirements = [
    // AM
    { role: "Aide", shift: "AM", max: 3 },
    { role: "Med Tech", shift: "AM", max: 2 },
    { role: "RCC", shift: "AM", max: 1 },

    // PM
    { role: "Aide", shift: "PM", max: 3 },
    { role: "Med Tech", shift: "PM", max: 2 },
    { role: "RCC", shift: "PM", max: 1 },
    { role: "Security", shift: "PM", max: 1 },

    // NOC
    { role: "Aide", shift: "NOC", max: 3 },
    { role: "Med Tech", shift: "NOC", max: 1 },
    { role: "Security", shift: "NOC", max: 1 },
  ];

  for (const req of requirements) {
    const role = await prisma.role.findUnique({
      where: { name: req.role },
    });

    const shift = await prisma.shift.findUnique({
      where: { name: req.shift },
    });

    if (!role || !shift) {
      console.log("Skipping requirement:", req.role, req.shift);
      continue;
    }

    await prisma.shiftRequirement.upsert({
      where: {
        roleId_shiftId: {
          roleId: role.id,
          shiftId: shift.id,
        },
      },
      update: {
        maxAllowed: req.max,
      },
      create: {
        roleId: role.id,
        shiftId: shift.id,
        maxAllowed: req.max,
      },
    });
  }

  console.log("Seeding complete");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
