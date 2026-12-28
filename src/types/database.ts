export type Actor = "user" | "gpt_agent" | "claude_agent";
export interface Tables {
  suppliers: {
    agent_name?: string;
    agent_phone?: string;
    minimum_order?: number | null;
    id: string;
    name: string;
    type: "product_supplier" | "contractor" | "internal_worker";
    category: string | null;
    phone: string | null;
    email: string | null;
    notes: string | null;
    active: boolean | null;
    created_at: string | null;
  };
  products: {
    carton_sizes?: (
      number | { packs: number; content: number; unit: string }
    )[];
    folder_id?: string | null;
    id: string;
    name: string;
    category: string;
    unit: string;
    current_qty: number;
    min_qty: number;
    preferred_supplier_id: string | null;
    backup_supplier_id: string | null;
    last_unit_price: number | null;
    notes: string | null;
    active: boolean | null;
    created_at: string | null;
    updated_at: string | null;
  };
  inventory_movements: {
    id: string;
    product_id: string;
    movement_type: "received" | "used" | "write_off" | "correction";
    qty_delta: number;
    reason: string | null;
    related_order_id: string | null;
    actor: Actor;
    reverted_by_id: string | null;
    created_at: string | null;
  };
  orders: {
    id: string;
    supplier_id: string;
    status:
      "draft" | "ordered" | "partially_received" | "received" | "cancelled";
    expected_date: string | null;
    received_date: string | null;
    invoice_image_url: string | null;
    total_amount: number | null;
    notes: string | null;
    created_at: string | null;
    updated_at: string | null;
  };
  order_items: {
    id: string;
    order_id: string;
    product_id: string | null;
    free_text_name: string | null;
    qty_ordered: number;
    qty_received: number | null;
    unit_price: number | null;
  };
  receiving_reviews: {
    id: string;
    order_id: string;
    supplier_id: string;
    quality_rating: number;
    on_time_status: "on_time" | "slightly_late" | "very_late";
    is_complete: boolean;
    defect_notes: string | null;
    defect_image_url: string | null;
    created_at: string | null;
  };
  shopping_list: {
    id: string;
    item_name: string;
    qty: string | null;
    status: "to_buy" | "in_cart" | "bought";
    linked_product_id: string | null;
    notes: string | null;
    created_at: string | null;
  };
  tickets: {
    id: string;
    title: string;
    location: string;
    description: string | null;
    priority: "low" | "normal" | "urgent";
    status: "open" | "waiting_contractor" | "in_progress" | "done";
    assigned_supplier_id: string | null;
    image_url: string | null;
    created_at: string | null;
    updated_at: string | null;
  };
  checklist_folders: Tables["inventory_folders"];
  checklist_templates: {
    checklist_folder_id?: string | null;
    id: string;
    title: string;
    phase: "departure" | "arrival" | "weekly" | "custom";
    items: string[];
    created_at: string | null;
  };
  checklist_runs: {
    checklist_folder_id?: string | null;
    id: string;
    template_id: string | null;
    title: string;
    completed_items: { label: string; done: boolean; answer?: string }[];
    status: "in_progress" | "completed";
    started_at: string | null;
    completed_at: string | null;
  };
  audit_logs: {
    id: string;
    entity_type: string;
    entity_id: string;
    action: string;
    old_data: unknown | null;
    new_data: unknown | null;
    reason: string | null;
    actor: Actor;
    created_at: string | null;
  };
  inventory_folders: {
    id: string;
    name: string;
    parent_id: string | null;
    created_at: string;
  };
  stock_counts: {
    revision?: string;
    id: string;
    title: string;
    created_at: string;
    status: "open" | "recorded" | "applied" | "cancelled";
    completed_at: string | null;
  };
  stock_lines: {
    id: string;
    count_id: string;
    item_id: string;
    name: string;
    path: string;
    unit: string;
    expected: number;
    actual: number | null;
  };
  notes: {
    id: string;
    body: string;
    sketch: string | null;
    pinned: boolean;
    created_at: string;
    updated_at: string;
  };
}
export const names = [
  "suppliers",
  "products",
  "inventory_movements",
  "orders",
  "order_items",
  "receiving_reviews",
  "shopping_list",
  "tickets",
  "checklist_templates",
  "checklist_runs",
  "audit_logs",
  "inventory_folders",
  "stock_counts",
  "stock_lines",
  "notes",
  "checklist_folders",
] as const;
export type State = { [K in keyof Tables]: Tables[K][] };
export interface SupplierScorecard {
  supplier_id: string;
  supplier_name: string;
  total_reviews: number;
  avg_quality_rating: number | null;
  completeness_pct: number;
  on_time_pct: number;
}
