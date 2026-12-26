/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, you can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * Stratalook Contacts Helper
 *
 * Observes address book directory events for the Contacts area.
 * This module does not modify address book storage or any core C++ files.
 *
 * Supported directory types:
 *  - SQLiteDirectory (local, JS_DIRECTORY_TYPE) — contacts stored in
 *    abook.sqlite / history.sqlite in the user profile.
 *  - CardDAVDirectory (CARDDAV_DIRECTORY_TYPE) — contacts synced with
 *    a remote CardDAV server.
 */

/**
 * Observer for address book directory events.
 * The observer is global and stays active for the life of the app.
 */
const StratalookAddrBookObserver = {
  QueryInterface: ChromeUtils.generateQI([
    "nsIObserver",
    "nsISupportsWeakReference",
  ]),

  _isObserving: false,

  ensureInitialized() {
    if (this._isObserving) {
      return;
    }
    Services.obs.addObserver(this, "addrbook-directory-created", true);
    this._isObserving = true;
  },

  observe(subject, topic, data) {
    if (topic != "addrbook-directory-created") {
      return;
    }
    try {
      const directory = subject.QueryInterface(Ci.nsIAbDirectory);
      if (
        directory.dirType == Ci.nsIAbManager.CARDDAV_DIRECTORY_TYPE ||
        directory.dirType == Ci.nsIAbManager.JS_DIRECTORY_TYPE
      ) {
        console.info(
          "StratalookContactsHelper: directory created:",
          directory.dirName
        );
      }
    } catch (ex) {
      console.warn("StratalookContactsHelper: error in observe:", ex);
    }
  },
};

/**
 * Stratalook Contacts Helper public API.
 */
export const StratalookContactsHelper = {
  /**
   * Initialize the helper. Call this when the address book UI loads.
   */
  init() {
    StratalookAddrBookObserver.ensureInitialized();
    console.info("StratalookContactsHelper: address book ready");
  },
};

// The observer is initialized explicitly via StratalookContactsHelper.init()
// when the address book UI loads. Keeping initialization out of module load
// avoids side effects on import.
