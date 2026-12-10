// data.js
export const checklistData = [
    { 
        id: 1, 
        task: "Document Object Model (DOM)", 
        completed: false,
        subitems: [
            { id: 101, task: "Main Concept", completed: false },
            { id: 102, task: "Methods and properties", completed: false },
            { id: 103, task: "Search / Access to existing elements", completed: false },
        ],
    },
    {
    id: 2, 
        task: "DOM Navigation", 
        completed: false,
        subitems: [
            { id: 201, task: "The &quot;document&quot; object", completed: false },
            { id: 202, task: "Node object", completed: false },
            { id: 203, task: "Tables", completed: false },
            { id: 204, task: "Forms", completed: false }
        ],
    },
    {
    id: 3, 
        task: "DOM Nodes", 
        completed: false,
        subitems: [
            { id: 301, task: "InnerText / InnerHTML", completed: false },
            { id: 302, task: "Getters / Setters", completed: false },
            { id: 303, task: "Creating methods: ", completed: false },
        ]
    },
    {
        id: 4, 
        task: "Browser Object Model (BOM)", 
        completed: false,
        subitems: [
            { id: 401, task: "location object", completed: false },
            { id: 402, task: "history object", completed: false },
            { id: 403, task: "etc", completed: false },
        ]
    },
    {
        id: 5, 
        task: "Events Handling", 
        completed: false,
        subitems: [
            { id: 501, task: "Phases of Event", completed: false },
            { id: 502, task: "Event Object", completed: false },
            { id: 503, task: "Events: mouse / keyboard / ...", completed: false },
        ]
    }
];
