/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, you can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * Stratalook Contacts Helper
 *
 * Hooks into address book load events to provide Stratalook-specific
 * contact directory initialization. This module does not modify any
 * core C++ files in comm/mailnews/addrbook/.
 *
 * Supported directory types:
 *  - SQLiteDirectory (local, JS_DIRECTORY_TYPE) — contacts stored in
 *    abook.sqlite / history.sqlite in the user profile.
 *  - CardDAVDirectory (CARDDAV_DIRECTORY_TYPE) — contacts synced with
 *    a remote CardDAV server.
 */

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  MailServices: "resource:///modules/MailServices.sys.mjs",
});

/**
 * Observer that listens to address book directory lifecycle events.
 * Does not modify C++ code; it only observes nsIObserver notifications.
 */
const StratalookAddrBookObserver = {
  QueryInterface: ChromeUtils.generateQI([
    "nsIObserver",
    "nsISupportsWeakReference",
  ]),

  _isObserving: false,

  _notifications: [
    "addrbook-directory-created",
    "addrbook-directory-updated",
    "addrbook-directory-deleted",
    "addrbook-directory-request-start",
    "addrbook-directory-request-end",
  ],

  /**
   * Start observing address book directory events.
   */
  ensureInitialized() {
    if (this._isObserving) {
      return;
    }
    for (const topic of this._notifications) {
      Services.obs.addObserver(this, topic, true);
    }
    this._isObserving = true;
  },

  /**
   * Stop observing address book directory events.
   */
  shutdown() {
    if (!this._isObserving) {
      return;
    }
    for (const topic of this._notifications) {
      try {
        Services.obs.removeObserver(this, topic);
      } catch (ex) {
        // Observer may not have been registered.
      }
    }
    this._isObserving = false;
  },

  /**
   * nsIObserver implementation for address book directory events.
   *
   * @param {nsISupports} subject
   * @param {string} topic
   * @param {string} data
   */
  observe(subject, topic, data) {
    try {
      switch (topic) {
        case "addrbook-directory-created": {
          subject.QueryInterface(Ci.nsIAbDirectory);
          this.onDirectoryCreated(subject);
          break;
        }
        case "addrbook-directory-updated": {
          subject.QueryInterface(Ci.nsIAbDirectory);
          this.onDirectoryUpdated(subject);
          break;
        }
        case "addrbook-directory-deleted": {
          subject.QueryInterface(Ci.nsIAbDirectory);
          this.onDirectoryDeleted(subject);
          break;
        }
        case "addrbook-directory-request-start":
          this.onDirectoryRequestStart(data);
          break;
        case "addrbook-directory-request-end":
          this.onDirectoryRequestEnd(data);
          break;
        default:
          break;
      }
    } catch (ex) {
      console.warn("StratalookContactsHelper: error in observe:", ex);
    }
  },

  /**
   * Called when a new address book directory is created.
   *
   * @param {nsIAbDirectory} directory
   */
  onDirectoryCreated(directory) {
    // Hook point for Stratalook-specific initialization of new directories.
    // SQLite (local) directories: no remote sync needed.
    // CardDAV directories: may need sync scheduling.
    if (directory.dirType == Ci.nsIAbManager.CARDDAV_DIRECTORY_TYPE) {
      console.info(
        "StratalookContactsHelper: CardDAV directory created:",
        directory.dirName
      );
    } else if (directory.dirType == Ci.nsIAbManager.JS_DIRECTORY_TYPE) {
      console.info(
        "StratalookContactsHelper: local SQLite directory created:",
        directory.dirName
      );
    }
  },

  /**
   * Called when an address book directory is updated.
   *
   * @param {nsIAbDirectory} directory
   */
  onDirectoryUpdated(directory) {
    // Hook point for Stratalook-specific directory update handling.
  },

  /**
   * Called when an address book directory is deleted.
   *
   * @param {nsIAbDirectory} directory
   */
  onDirectoryDeleted(directory) {
    // Hook point for Stratalook-specific cleanup on directory deletion.
  },

  /**
   * Called when a CardDAV directory starts a sync request.
   *
   * @param {string} uid - UID of the directory.
   */
  onDirectoryRequestStart(uid) {
    // Hook point for Stratalook-specific sync-start handling.
  },

  /**
   * Called when a CardDAV directory finishes a sync request.
   *
   * @param {string} uid - UID of the directory.
   */
  onDirectoryRequestEnd(uid) {
    // Hook point for Stratalook-specific sync-end handling.
  },
};

/**
 * Stratalook Contacts Helper public API.
 */
export const StratalookContactsHelper = {
  /**
   * Initialize the helper. Call this when the address book UI loads.
   * Hooks into the about-addressbook-ready event and directory observers.
   *
   * @param {Window} [window] - The address book window, if available.
   */
  init(window) {
    StratalookAddrBookObserver.ensureInitialized();

    if (window) {
      // init() is invoked right after the about-addressbook-ready event is
      // dispatched in aboutAddressBook.js, so run the ready handler directly.
      this.onAddressBookReady(window);

      // Handle unload for cleanup.
      window.addEventListener("unload", () => {
        StratalookAddrBookObserver.shutdown();
      });
    }
  },

  /**
   * Called when the address book UI is fully loaded.
   *
   * @param {Window} window
   */
  onAddressBookReady(window) {
    console.info("StratalookContactsHelper: address book ready");

    // Enumerate existing directories for Stratalook-specific setup.
    const directories = lazy.MailServices.ab.directories;
    for (const dir of directories) {
      if (dir.dirType == Ci.nsIAbManager.CARDDAV_DIRECTORY_TYPE) {
        // CardDAV directory: ensure sync is scheduled if needed.
        this.ensureCardDAVSync(dir);
      } else if (dir.dirType == Ci.nsIAbManager.JS_DIRECTORY_TYPE) {
        // SQLite (local) directory: no remote sync needed.
      }
    }
  },

  /**
   * Ensure a CardDAV directory is set up for sync.
   * Does not modify C++ — uses the existing nsIAbDirectory API.
   *
   * @param {nsIAbDirectory} directory
   */
  ensureCardDAVSync(directory) {
    // Hook point: schedule or trigger CardDAV sync for Stratalook.
    // The directory.syncWithServer() method is available on CardDAV directories.
    // Actual sync is triggered by the user via the "Synchronize" context menu
    // or by Thunderbird's built-in sync scheduler.
  },

  /**
   * Get a summary of all address book directories.
   *
   * @returns {Array<{name: string, type: string, uid: string}>}
   */
  getDirectorySummary() {
    const result = [];
    for (const dir of lazy.MailServices.ab.directories) {
      let type = "unknown";
      if (dir.dirType == Ci.nsIAbManager.JS_DIRECTORY_TYPE) {
        type = "sqlite-local";
      } else if (dir.dirType == Ci.nsIAbManager.CARDDAV_DIRECTORY_TYPE) {
        type = "carddav";
      } else if (dir.dirType == Ci.nsIAbManager.LDAP_DIRECTORY_TYPE) {
        type = "ldap";
      }
      result.push({
        name: dir.dirName,
        type,
        uid: dir.UID,
      });
    }
    return result;
  },

  /**
   * Shutdown the helper and clean up observers.
   */
  shutdown() {
    StratalookAddrBookObserver.shutdown();
  },
};

// The observer is initialized explicitly via StratalookContactsHelper.init()
// when the address book UI loads. Keeping initialization out of module load
// avoids side effects on import.
