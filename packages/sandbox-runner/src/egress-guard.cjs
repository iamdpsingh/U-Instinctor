"use strict";
// Fail-closed Node.js defense-in-depth egress blocker loaded via NODE_OPTIONS=--require
// when kernel-level netns/Seatbelt is supplemented inside local sandbox verification.
const net = require("node:net");
const dns = require("node:dns");
const http = require("node:http");
const https = require("node:https");

function blocked(op) {
  const err = new Error(`UINST_SANDBOX_EGRESS_DENIED: outbound ${op} blocked (network_egress=deny_all)`);
  err.code = "EACCES";
  return err;
}

net.Socket.prototype.connect = function deniedConnect() {
  const err = blocked("socket.connect");
  process.nextTick(() => this.emit("error", err));
  return this;
};

net.connect = () => {
  throw blocked("net.connect");
};
net.createConnection = net.connect;

dns.lookup = (_host, _opts, cb) => {
  const callback = typeof _opts === "function" ? _opts : cb;
  if (typeof callback === "function") {
    process.nextTick(() => callback(blocked("dns.lookup")));
    return;
  }
  throw blocked("dns.lookup");
};

http.request = () => {
  throw blocked("http.request");
};
http.get = http.request;
https.request = () => {
  throw blocked("https.request");
};
https.get = https.request;

if (typeof globalThis.fetch === "function") {
  globalThis.fetch = async () => {
    throw blocked("fetch");
  };
}
