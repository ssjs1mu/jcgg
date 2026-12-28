const a=require("assert");global.window={};require("../js/pod.js");const P=window.POD;const T="Order No ZHPWB27-OR-0011112222\n Total 4979.3 113.3 4866 188.65 5054.65\n Challan verified by:\n Receiver, 9*** (20 Dec ‘26 at 02:15PM)";
a.deepEqual(P.read(T),{order:"ZHPWB27-OR-0011112222",total:5054.65,date:"2026-12-20"});a.equal(P.read("TAX INVOICE\nTotal 10 20"),null);
a.equal(P.covered(5054.65,[{total:1717},{total:3337.65}],[]),"bills");a.equal(P.covered(100,[],[{total:100}]),"pod");a.equal(P.covered(100,[{total:60}],[]),"");console.log("pod ok");
a.equal(P.read("TAX INVOICE\nInvoice Number\nOrder No. ZHPWB27-OR-0011112222\nTotal 10 20\nhandshake done via delivery challan at the time of accepting delivery"),null);console.log("invoice is no pod ok");
