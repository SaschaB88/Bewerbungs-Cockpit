"use strict";

// Die Oberfläche braucht keine Browser-Berechtigung (Benachrichtigungen und
// Dateidialoge laufen im Main-Prozess), deshalb wird jede Anfrage abgelehnt.
function denyPermissions(session) {
  session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  session.setPermissionCheckHandler(() => false);
}

module.exports = { denyPermissions };
