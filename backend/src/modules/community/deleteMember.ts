import type {Application} from "express";
import {prisma} from "../../lib/prisma";
import {AppError} from "../../middleware/errorHandler";

export async function deleteMember(app:Application,id:string,passwordHash?:string) {
  const peers = await prisma.$transaction(async tx => {
    const locked = await tx.$queryRaw<{id:string}[]>`SELECT id FROM "User" WHERE id = ${id} AND role = 'USER' FOR UPDATE`;
    if (!locked.length) throw new AppError(404, "Member not found");
    const pendingPayment=await tx.membershipPayment.findFirst({where:{userId:id,status:"pending"},select:{id:true}});
    if(pendingPayment)throw new AppError(409,"Finish or cancel your pending checkout before deleting this account.","CHECKOUT_PENDING");
    const matches = await tx.interaction.findMany({where: {senderId: id, type: "MATCH"}, select: {receiverId: true}});
    await tx.notice.deleteMany({where: {actorId: id}});
    await tx.swipeEvent.deleteMany({where: {targetId: id}});
    await tx.user.delete({where: {id, role: "USER", passwordHash}, select: {id: true}});
    return matches;
  });
  for (const peer of peers) app.emit("chat:changed", id, peer.receiverId);
  app.emit("chat:deactivated", id);
}
