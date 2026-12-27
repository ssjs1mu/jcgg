const a=require("assert");global.window={J:{}};require("../js/bankrules.js");const B=window.BANKRULES;
a.equal(B.hit("atm|cash|self","28 Apr 2026 ATM / CASH /61181/ XXXX"),true);a.equal(B.hit("atm|cash|self","UPI/CASHFREE PAYMENTS/12"),false);
a.equal(B.sig("MPAYUPITRTR180320321620SOMENAMEUCBAXXX839 634290390413/08-12-26 18:03:21"),B.sig("MPAYUPITRTR080428577893SOMENAMEUCBAXXX839 627932720572/06-10-26 08:04:29"));a.notEqual(B.sig("MPAYUPITRTR1803203SOMENAMEUCBAXXX839"),B.sig("MPAYUPITRTR1803203SOMENAMEINDBXXX850"));
a.equal(B.agree(["x","x"]),"x");a.equal(B.agree(["x"]),"");a.equal(B.agree(["x","y"]),"");console.log("bankrules ok");
