namespace Backend.Auth
{
    // One module in the Control Unit: its key (what is stored), the label shown
    // on screen, the actions it offers, and which of those actions can be made
    // to need approval.
    public record PermissionModule(
        string Key,
        string Label,
        string[] Actions,
        string[] ApprovalActions);

    // Modules are grouped only for the screen; the grouping has no meaning in the data.
    public record PermissionGroup(string Name, PermissionModule[] Modules);

    // Every module and action the Control Unit can grant.
    //
    // Each module carries its own action list rather than sharing one list, because
    // the actions are not the same everywhere: you mark attendance, you do not "add"
    // it; a report can only be viewed. Giving every module the same five actions
    // would put choices on screen that mean nothing.
    public static class PermissionCatalog
    {
        private static readonly string[] OnlyDelete = { "Delete" };
        private static readonly string[] NoApproval = System.Array.Empty<string>();

        public static readonly PermissionGroup[] Groups =
        {
            new("Management", new PermissionModule[]
            {
                new("Clients",     "Clients",            new[] { "View", "Add", "Edit", "Delete" },           OnlyDelete),
                new("Employees",   "Employees",          new[] { "View", "Add", "Edit", "Delete" },           OnlyDelete),
                new("Materials",   "Materials",          new[] { "View", "Add", "Edit", "Manage", "Delete" }, OnlyDelete),
                new("Projects",    "Projects",           new[] { "View", "Add", "Edit", "Manage", "Delete" }, OnlyDelete),
                new("Suppliers",   "Suppliers",          new[] { "View", "Add", "Edit", "Delete" },           OnlyDelete),
                // Receive is its own action: writing an order and taking the
                // material in are different jobs, and often different people.
                new("PurchaseOrders","Purchase Orders",   new[] { "View", "Add", "Edit", "Receive", "Delete" }, OnlyDelete),
                // One-off project costs (plot, transfer, taxes, possession), shown on a project's page.
                new("Expenses",    "Project Expenses",   new[] { "View", "Add", "Edit", "Delete" },           OnlyDelete),
                new("Assignments", "Assignments",        new[] { "View", "Add", "Edit", "Delete" },           OnlyDelete),
                new("Attendance",  "Attendance",         new[] { "View", "Mark" },                            NoApproval),
                new("Salaries",    "Salaries",           new[] { "View", "Manage" },                          NoApproval),
                new("Billing",     "Billing & Invoices", new[] { "View", "Manage" },                          NoApproval),
                new("Reports",     "Reports",            new[] { "View" },                                    NoApproval),
                // The AI assistant. One toggle: when on, the user can use it. It still
                // answers only from the data their other permissions allow.
                new("AI",          "AI Assistant",       new[] { "View" },                                    NoApproval),
            }),

            new("Field Access", new PermissionModule[]
            {
                // The site engineer's view, limited to their own site through the linked
                // employee record. Manage covers everything they do there: marking
                // attendance, updating progress, requesting material.
                new("Field", "Field View", new[] { "View", "Manage" }, NoApproval),
            }),

            new("Workspace", new PermissionModule[]
            {
                // Messages and Approvals delete straight away. Sending a delete in
                // Approvals for approval would have nowhere to go.
                new("Messages",         "Messages",          new[] { "View", "Delete" },           NoApproval),
                new("Approvals",        "Approvals",         new[] { "View", "Manage", "Delete" }, NoApproval),
                // Reviewing site engineers' material requests, kept separate from Materials
                // so an engineer who raises a request can never approve their own.
                new("MaterialRequests", "Material Requests", new[] { "View", "Manage" },           NoApproval),
            }),
        };

        // All modules in one flat list, for lookups.
        public static IEnumerable<PermissionModule> AllModules =>
            Groups.SelectMany(g => g.Modules);

        public static PermissionModule? FindModule(string key) =>
            AllModules.FirstOrDefault(m =>
                string.Equals(m.Key, key, StringComparison.OrdinalIgnoreCase));

        // True when this module exists and offers this action.
        public static bool IsValid(string module, string action)
        {
            var found = FindModule(module);
            return found is not null &&
                   found.Actions.Contains(action, StringComparer.OrdinalIgnoreCase);
        }

        // True when this action can be made to need approval. Switching approval on
        // for anything else would store a flag nothing ever reads.
        public static bool CanRequireApproval(string module, string action)
        {
            var found = FindModule(module);
            return found is not null &&
                   found.ApprovalActions.Contains(action, StringComparer.OrdinalIgnoreCase);
        }
    }
}
