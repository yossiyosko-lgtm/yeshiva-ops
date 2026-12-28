import { save, read } from "../db/localDb";
import { shopping, ticket, summary, scores } from "./ops";
export const agentApi = (actor: "gpt_agent" | "claude_agent") => ({
  addShoppingItem: (name: string, qty = "1", notes = "") =>
    save("shopping_list", shopping(name, qty, notes), undefined, actor),
  createTicket: (title: string, location: string) =>
    save("tickets", ticket(title, location), undefined, actor),
  getLowStockReport: async () => summary(await read()).low,
  getSupplierScorecards: async () => scores(await read()),
});
