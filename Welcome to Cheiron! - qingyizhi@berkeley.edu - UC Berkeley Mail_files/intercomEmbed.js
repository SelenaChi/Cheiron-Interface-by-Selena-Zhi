let isManualOpen = false;

// Intercom attaches this class to the messenger frame when the
// user expands an article.
const CLASS_NAME_EXPANDED = 'intercom-with-namespace-guzapq';

// We need to hardcode the expanded width because the the width
// is set with a transition, so we don't have it yet when the
// mutation is detected.
const EXPANDED_WIDTH = 688;

const LINK_PATTERN = /.*streak\.com\/a\/(\w*)?(?:\/([\w|\-|_]*))?(?:\/([\w|\-_]*))?(?:\?(.*))?/;
// we need this var to make sure we don't accidentally post 'widgetHidden' when
// going from borderless view to notifications view
let isOnShow = false;

// Intercom incorrect, tries to access the parent object. Added this monkey patch to make things works
const originalParent = window.parent;
window.parent = {
  postMessage: (...args) => {
    return originalParent.postMessage(...args);
  },
};

function isExpandMutation(mutation) {
  return (
    mutation.type === 'attributes' &&
    mutation.attributeName === 'class' &&
    mutation.target.classList.contains('intercom-messenger-frame') &&
    mutation.target.classList.contains(CLASS_NAME_EXPANDED)
  );
}


// observe mutations to Intercom's the iframe so that we can resize our iframe
// bridge to the correct height
document.addEventListener('DOMContentLoaded', function () {
  let notificationsFrameObserver;

  let height = 0;
  let width = 0;
  let hasRegisteredClickHandler = false;
  const intercomNodeObserver = new MutationObserver(mutationsList => {
    for (const mutation of mutationsList) {
      if (mutation.type === 'childList') {
        const removedNotifications = mutation?.removedNodes?.[0]?.classList ?? false;
        const removedBorderless = mutation?.removedNodes?.[0]?.firstChild?.classList ?? false;

        const hasRemovedNotifications =
          removedNotifications && removedNotifications.contains('intercom-notifications-frame');
        const hasRemovedBorderless =
          removedBorderless && removedBorderless.contains('intercom-borderless-frame');

        const hasRemovedNotificationsFrame =
          (mutation?.removedNodes?.[0]?.name ?? null) === 'intercom-notifications-frame';

        if (
          !isOnShow &&
          (hasRemovedNotifications || hasRemovedBorderless || hasRemovedNotificationsFrame)
        ) {
          window.parent.postMessage(
            {
              height: 0,
              type: 'widgetHidden',
              width: 0,
            },
            '*',
          );
        }

        // observer for when the view when unread messages are loaded at once in a stacked card style.
        // ic renders this a little differently than other messages so we have to set up it's own observer.
        const notificationsFrame =
          (mutation?.addedNodes?.[0]?.name ?? null) === 'intercom-notifications-frame'
            ? mutation.addedNodes[0]
            : null;

        if (
          notificationsFrame &&
          notificationsFrame.contentDocument &&
          !notificationsFrameObserver
        ) {
          notificationsFrameObserver = new MutationObserver(mutationsList => {
            for (let mutation of mutationsList) {
              const heightDiv = notificationsFrame.contentDocument.querySelector('div[height]');
              const notificationsContainer =
                notificationsFrame.contentDocument.querySelector('.intercom-notifications');

              // widths not correctly set, prob due to our iframe inception,
              // so make widths what they normally would be
              notificationsContainer.style.width = `${350}px`;
              notificationsFrame.style.width = `${360}px`;

              if (heightDiv && notificationsContainer) {
                window.parent.postMessage(
                  {
                    height: heightDiv.clientHeight + 29, // height the card stack + height of close button container
                    type: 'widgetResized',
                    width: 451, // the width of the streak iframe
                  },
                  '*',
                );
              }
            }
          });

          notificationsFrameObserver.observe(notificationsFrame.contentDocument, {
            childList: true,
            subtree: true,
          });
        }

        // Not sure what's happening with the interals of Intercom, on second+
        // launches of their messenger, the correct styles is not applied to
        // their own elements. On first launch of a refresh, the style is
        // correct ¯\_(ツ)_/¯.
        const messengerFrame = document.querySelector('iframe[name="intercom-messenger-frame"]');

        if (isManualOpen && messengerFrame) {
          if (!hasRegisteredClickHandler) {
            hasRegisteredClickHandler = true;
            messengerFrame.contentWindow.document.body.addEventListener('click', function (event) {
              const {target} = event;
              if (target.nodeName !== 'A' || !target.href || !target.href.match(LINK_PATTERN)) {
                return;
              }
              event.preventDefault();
              window.parent.postMessage(
                {
                  type: 'appLinkClicked',
                  link: target.href,
                },
                '*',
              );
            });
          }

          const homeHeader = messengerFrame.contentDocument.querySelector(
            '.intercom-1dd7san.e1nh735m0',
          );
          const homeScrollBody = messengerFrame.contentDocument.querySelector(
            '.intercom-1b1hdla.ejdnm0c1',
          );

          if (homeHeader && homeScrollBody) {
            // copy hard coded values set by Intercom, only need to do this first
            // load when Intercom is launched by the user
            homeHeader.style.height = '231px';
            homeScrollBody.style.paddingTop = '167px';
            isManualOpen = false;
          }
        }
      }

      if (mutation.attributeName === 'style') {
        const notificationsFrame = document.querySelector('.intercom-notifications-frame');
        const borderlessFrame = document.querySelector('.intercom-borderless-frame');

        if (notificationsFrame) {
          height = parseInt(notificationsFrame.style.height);
          width = notificationsFrame.offsetWidth;
        } else if (borderlessFrame) {
          height = parseInt(borderlessFrame.style.height);
          width = borderlessFrame.offsetWidth;
        }

        if (notificationsFrame || borderlessFrame) {
          window.parent.postMessage(
            {
              height,
              type: 'widgetResized',
              width,
            },
            '*',
          );
        }
      }

      /**
       * When the user expand an article in the Intercom frame, Intercom
       * toggles a class to change the width.
       */
      if (isExpandMutation(mutation)) {
        const height = document.body.clientHeight;
        window.parent.postMessage({type: 'widgetResized', height, width: EXPANDED_WIDTH}, '*');
      }
    }
  });

  intercomNodeObserver.observe(document, {
    attributes: true,
    childList: true,
    subtree: true,
  });
});

// Copied from the Intercom docs
// https://developers.intercom.com/docs/single-page-app
// var EXAMPLE_INTERCOM_APP_ID = "fyq3wodw";
var INTERCOM_APP_ID = 's2vr393z';

(function () {
  var w = window;
  var ic = w.Intercom;
  if (typeof ic === 'function') {
    ic('reattach_activator');
    ic('update', window.intercomSettings);
  } else {
    var d = document;
    var i = function () {
      i.c(arguments);
    };
    i.q = [];
    i.c = function (args) {
      i.q.push(args);
    };
    w.Intercom = i;

    function l() {
      var s = d.createElement('script');
      s.type = 'text/javascript';
      s.async = true;
      s.src = 'https://widget.intercom.io/widget/' + INTERCOM_APP_ID;
      var x = d.getElementsByTagName('script')[0];
      x.parentNode.insertBefore(s, x);
    }
    if (w.attachEvent) {
      w.attachEvent('onload', l);
    } else {
      w.addEventListener('load', l, false);
    }
  }
})();

window.addEventListener('load', function (event) {
  if (window.parent) {
    window.parent.postMessage('loaded', '*');
  }
});

window.addEventListener('message', function (event) {
  if (
    !/^(chrome|safari(-web)?)-extension:/.test(event.origin) &&
    ['https://mail.google.com', 'https://inbox.google.com'].indexOf(event.origin) < 0
  ) {
    return;
  }

  try {
    switch (event.data.type) {
      case 'configure':
        window.Intercom('boot', {
          app_id: INTERCOM_APP_ID,
          email: event.data.userEmail,
          // need force_update_prop to force intercom to reload
          force_update_prop: Date.now(),
          user_id: event.data.userKey,
          // When the JWT rollout experiment is enabled, authenticate via
          // intercom_user_jwt. Otherwise fall back to the legacy user_hash
          // so that extension builds that predate the JWT plumbing keep
          // working. Only one of the two should be set on a given boot.
          ...(event.data.useJwt && event.data.userKeyJwt
            ? {intercom_user_jwt: event.data.userKeyJwt}
            : {user_hash: event.data.userKeyHash}),
          // To programmatically control showing/hiding the launcher, you must
          // set this property. However, setting this property, overrides any
          // configuration set in Intercom's Messenger Settings.

          // To control showing/hiding the launcher via Intercom, do not set
          // the hide_default_launcher property. As long as the user is added
          // to a Streak experiment that loads the Intercom library, launcher
          // visibility can be controlled via Messenger Settings.

          // Lastly, if the launcher is hidden, messages sent by Streak will not
          // initiate showing the launcher and the user will not see the message
          // until the launcher is shown.

          // hide_default_launcher: true,
        });

        window.Intercom('onHide', () => {
          isManualOpen = false;
          isOnShow = false;
          event.source.postMessage(
            {
              type: 'widgetHidden',
            },
            event.origin,
          );
        });

        window.Intercom('onShow', () => {
          isOnShow = true;
          event.source.postMessage(
            {
              type: 'widgetShown',
            },
            event.origin,
          );
        });

        event.source.postMessage(
          {
            type: 'configured',
          },
          event.origin,
        );
        break;
      case 'event':
        window.Intercom('trackEvent', event.data.name);
        window.Intercom('update', {
          email: event.data.userEmail,
          // need force_update_prop to force intercom to reload
          force_update_prop: Date.now(),
          user_id: event.data.userKey,
          ...(event.data.useJwt && event.data.userKeyJwt
            ? {intercom_user_jwt: event.data.userKeyJwt}
            : {user_hash: event.data.userKeyHash}),
        });
        break;
      case 'hideLauncher':
        window.Intercom('update', {
          hide_default_launcher: true,
        });
        break;
      case 'showMessages':
        isManualOpen = true;
        window.Intercom('show');
        break;
      case 'showNewMessage':
        isManualOpen = true;
        window.Intercom('showNewMessage', event.data.message);
        break;
      case 'updateHash':
        // Use document.location.replace so we don't add a history entry and
        // pollute the page's history stack. Yes, in Chrome an iframe's
        // navigations add to the main page's history stack.
        document.location.replace(document.location.href.replace(/#.*/, '') + event.data.hash);
        window.Intercom('update');
        break;
    }
  } catch (e) {
    event.source.postMessage(
      {
        errorMessage: e.message,
        originalMessageType: event.data.type,
        type: 'error',
      },
      event.origin,
    );
  }
});
