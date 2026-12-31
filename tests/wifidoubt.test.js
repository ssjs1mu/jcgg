/* Which phone requests get a warning. */
const fs=require("fs"),a=require("assert");const s=fs.readFileSync(__dirname+"/../js/wifiatt.js","utf8");
const J={};new Function("J",s.match(/const doubt=.*J\.wfDoubt=doubt;/)[0])(J);
a.equal(J.wfDoubt("aa:00:00:00:00:01",{code:"003"}),null);a.equal(J.wfDoubt("aa:00:00:00:00:01",{code:"003",same:1}),null);
a.equal(J.wfDoubt("a8:00:00:00:00:01",{code:"003"})[0],"warn");a.equal(J.wfDoubt("aa:00:00:00:00:01",{code:"003",same:3})[0],"bad");
a.match(J.wfDoubt("aa:00:00:00:00:01",{code:"011",also:["003"]})[1],/003, 011/);console.log("wifi doubt: passed, 0 failed");
