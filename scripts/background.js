var TAB_AVAILABILITY_TIMEOUT = 150;
let planCheckTime = 864 * 1000 * 100; //one day
const isFirefox = typeof InstallTrigger !== 'undefined';
const isFirefoxBrowser = chrome.runtime.getURL('').startsWith('moz-extension://');
const isChromeBrowser = chrome.runtime.getURL('').startsWith('chrome-extension://');
let intialTab = 0;
var appConfigSettings = {};
var Base64={_keyStr:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=",encode:function(e){var t="";var n,r,i,s,o,u,a;var f=0;e=Base64._utf8_encode(e);while(f<e.length){n=e.charCodeAt(f++);r=e.charCodeAt(f++);i=e.charCodeAt(f++);s=n>>2;o=(n&3)<<4|r>>4;u=(r&15)<<2|i>>6;a=i&63;if(isNaN(r)){u=a=64}else if(isNaN(i)){a=64}t=t+this._keyStr.charAt(s)+this._keyStr.charAt(o)+this._keyStr.charAt(u)+this._keyStr.charAt(a)}return t},decode:function(e){var t="";var n,r,i;var s,o,u,a;var f=0;e=e.replace(/[^A-Za-z0-9\+\/\=]/g,"");while(f<e.length){s=this._keyStr.indexOf(e.charAt(f++));o=this._keyStr.indexOf(e.charAt(f++));u=this._keyStr.indexOf(e.charAt(f++));a=this._keyStr.indexOf(e.charAt(f++));n=s<<2|o>>4;r=(o&15)<<4|u>>2;i=(u&3)<<6|a;t=t+String.fromCharCode(n);if(u!=64){t=t+String.fromCharCode(r)}if(a!=64){t=t+String.fromCharCode(i)}}t=Base64._utf8_decode(t);return t},_utf8_encode:function(e){e=e.replace(/\r\n/g,"\n");var t="";for(var n=0;n<e.length;n++){var r=e.charCodeAt(n);if(r<128){t+=String.fromCharCode(r)}else if(r>127&&r<2048){t+=String.fromCharCode(r>>6|192);t+=String.fromCharCode(r&63|128)}else{t+=String.fromCharCode(r>>12|224);t+=String.fromCharCode(r>>6&63|128);t+=String.fromCharCode(r&63|128)}}return t},_utf8_decode:function(e){var t="";var n=0;var r=c1=c2=0;while(n<e.length){r=e.charCodeAt(n);if(r<128){t+=String.fromCharCode(r);n++}else if(r>191&&r<224){c2=e.charCodeAt(n+1);t+=String.fromCharCode((r&31)<<6|c2&63);n+=2}else{c2=e.charCodeAt(n+1);c3=e.charCodeAt(n+2);t+=String.fromCharCode((r&15)<<12|(c2&63)<<6|c3&63);n+=3}}return t}}


function deferred() {
	let thens = []
	let catches = []

	let status
	let resolvedValue
	let rejectedError

	return {
		resolve: value => {
			status = 'resolved'
			resolvedValue = value
			thens.forEach(t => t(value))
      thens = [] // Avoid memleaks.
  },
  reject: error => {
  	status = 'rejected'
  	rejectedError = error
  	catches.forEach(c => c(error))
      catches = [] // Avoid memleaks.
  },
  then: cb => {
  	if (status === 'resolved') {
  		cb(resolvedValue)
  	} else {
  		thens.unshift(cb)
  	}
  },
  catch: cb => {
  	if (status === 'rejected') {
  		cb(rejectedError)
  	} else {
  		catches.unshift(cb)
  	}
  },
}
}

if (typeof browser != 'object') {
	browser = chrome;
}
if (typeof importScripts === 'function') {
	importScripts("crossbrowser.js", "genlib.js", "lm-studio-ocr.js", "chromereload.js");
}

/*
 * how does the enable/disable icon work?
 * Ans: website:document.ready -> 'ready' message to background -> enables icon
 *
 * how does clicking on the extension icon work?
 * Ans: action:onclick -> 'enableselection' event to specific tab -> selection enabled in that tab
 */
 var activeOnTab = {};
 var isUpdated = false;
 const screenshotDelay = 3000;
 setInterval(checkPlanEveryDay, planCheckTime);
 let nextInvocationId = 0;
 let port = null;
 let portResolveList = {};
 let fileaccessPort = null;
 let params;
 let totalSize;
 let optionsTabId;
 let imageURI = '';
 let imagepath;
 let errorConnect = false;
 let fileaccessConnectError = false;

 const setBadge = function (textLabel, tabId) {
 	browser.action.setBadgeText({ text: textLabel, tabId: tabId });
 	if (textLabel) {
 		browser.action.setBadgeBackgroundColor({ color: "#0366d6" });
		browser.action.setBadgeTextColor && browser.action.setBadgeTextColor({ color: "white" }); // Probably not supported in chrome
	}
}


const getFileAccessVersion = () => {
	invokeAsync('get_version').
	then(result => {
		browser.runtime.sendMessage({ evt: 'fileaccess_module_version', version: result });
	}).catch(err => {});
}
const fetchLocalFiles = (fileUrl) => {
	return new Promise(resolve => {
		fetch(fileUrl)
		.then(response => response.text())
		.then(data => {
			resolve(data);
		});

	});
}
const storageGet = (area, defaults) => {
	return new Promise((resolve, reject) => {
		area.get(defaults, items => {
			const error = chrome.runtime.lastError;
			if (error) {
				reject(new Error(error.message));
			} else {
				resolve(items);
			}
		});
	});
};

const getLmStudioSettings = async (overrides = {}) => {
	const defaults = LmStudioOcr.DEFAULTS;
	const settings = await storageGet(browser.storage.sync, {
		lmStudioBaseUrl: defaults.baseUrl,
		lmStudioModel: defaults.model,
		lmStudioPrompt: defaults.prompt,
		lmStudioMaxTokens: defaults.maxTokens
	});
	const secrets = await storageGet(browser.storage.local, { lmStudioApiKey: defaults.apiKey });
	return Object.assign({
		baseUrl: settings.lmStudioBaseUrl,
		model: settings.lmStudioModel,
		prompt: settings.lmStudioPrompt,
		maxTokens: settings.lmStudioMaxTokens,
		timeout: defaults.timeout,
		apiKey: secrets.lmStudioApiKey
	}, overrides);
};

const testFileAccess = () => {
	var file;
	invokeAsync('get_special_folder_path', 'UserProfile').
	then(folder => {
		file = folder + (folder[ 0 ] === '/' ? '/' : '\\') + 'a9t9fileaccesstest';
		return invokeAsync('write_all_text', { path: file, content: '' });
	}).
	then(writeOk => {
		if (writeOk)
			return invokeAsync('delete_file', { path: file });
		return Promise.reject('can not create file');
	}).
	then(deleteOk => {
		if (deleteOk)
			browser.runtime.sendMessage({ evt: 'fileaccess_module_test', result: true });
		else
			return Promise.reject('can not delete file');
	}).
	catch(() => browser.runtime.sendMessage({ evt: 'fileaccess_module_test', result: false }));
}

const onMessageReceiveFromDesktopCapture = (message) => {
	if (!message.result) {
		return;
	}
};
const connectAsync = () => {
	errorConnect = false;
	port = browser.runtime.connectNative("com.a9t9.kantu.file_access");
	port.onMessage.addListener(function (msg) {

		var id = msg.id;
		if (portResolveList[ id ]) {
			portResolveList[ id ](msg.result);
			delete portResolveList[ id ];
		}
		if ( msg.result.exitCode == undefined) {

			try {


				if (typeof msg.result === "object") {
					browser.storage.sync.get({
						ocrEngine: 'OcrLmStudio'
					}, function (items) {


						imageURI = btoa(atob(imageURI) + atob(msg.result.buffer))
						if (msg.result.rangeEnd >= totalSize || msg.result.rangeEnd <= msg.result.rangeStart) {
							msg.result.buffer = imageURI;
							browser.tabs.sendMessage(optionsTabId, {
								evt: 'desktopcaptureData',
								imagepath:imagepath,
								ocrEngine:items.ocrEngine,
								result: msg.result
							});
						} else {
							params = {
								path: imagepath,
								rangeStart: msg.result.rangeEnd
							}
							invokeAsync("read_file_range", params);
						}      	
					})

				} else if (typeof msg.result === "number") {

					totalSize = msg.result;
					invokeAsync("read_file_range", params);
				}	

			} catch (e) {
				return false
			}

		}

	});
	port.onDisconnect.addListener(function () {
		errorConnect = true;
		//
	});
}
function isLetter(str) {
	try {
		return str.match(/[a-z]/i);
	} catch (e) {
		return false
	}
}
const invokeAsync = (method, params) => {
	try {
		const id = nextInvocationId++;
		const requestObject = {
			id: id,
			method: method,
			params: params
		};
		return new Promise(resolve => {
			portResolveList[ id ] = resolve;
			port.postMessage(requestObject);
		});
	}
	catch (err) {
		console.log('error occured', err);
		return Promise.reject(err);
	}
};
connectAsync();
function updateIcons() {
	for (var tabId in activeOnTab) {
		if (activeOnTab.hasOwnProperty(tabId)) {
			// if (activeOnTab[tabId]) {
			// 	disableIcon(+tabId);
			// } else {
				enableIcon(+tabId);
			//}
		}
	}
	browser.tabs.query({}, function (tabs) {
		for (var i = 0; i < tabs.length; i++) {
			var tab = tabs[ i ];
			//if (/^chrome:/.test(tab.url)) {
			//	disableIcon(tab.id);
			// else {
				enableIcon(tab.id);
			//	}
		}
	});
}

function onInstallActiveTab() {
	browser.tabs.query({}, function (tabs) {
		for (var i = 0; i < tabs.length; i++) {
			var tab = tabs[ i ];
			if (tab && tab.active && tab.id) {
				intialTab = tab.id;
			}
		}
	});
}


function enableIcon(tabId) {
	activeOnTab[ tabId ] = true;
	browser.action.enable(tabId);
	// if (isUpdated) {
	// 	browser.action.setIcon({
	// 		'path': {	// new text icon
	// 				"16": "images/copyfish-16.png",
	// 				"32": "images/copyfish-32.png",
	// 				"48": "images/copyfish-48.png",
	// 				"128": "images/copyfish-128.png"
	// 		},
	// 		tabId: tabId
	// 	});
	// 	setBadge('New',tabId);
	// } 
	// else {
	// 	browser.action.setIcon({
	// 		'path': {
	// 				"16": "images/copyfish-16.png",
	// 				"32": "images/copyfish-32.png",
	// 				"48": "images/copyfish-48.png",
	// 				"128": "images/copyfish-128.png"
	// 		},
	// 		tabId: tabId
	// 	});
	// 	setBadge('',tabId);
	// }
}
function disableIcon(tabId) {
	activeOnTab[ tabId ] = false;
	browser.action.disable(tabId);
	browser.action.setIcon({
		'path': {	// disabled icon here need to add text
			"16": "images/copyfish-16.png",
			"32": "images/copyfish-32.png",
			"48": "images/copyfish-48.png",
			"128": "images/copyfish-128.png"
		},
		tabId: tabId
	});
}
function checkPlanEveryDay() {
	browser.storage.sync.get([ 'lastPlanCheck', "key" ], function (result) {
		const currentDate = new Date().getTime();
		let planCheck = result.lastPlanCheck;
		if (result.key) {
			let check_key_interval;
			//clearTimeout(check_key_interval);
			//check_key_interval = setTimeout(checkPlanEveryDay, 60 * 1000 * 60);
			// if (!planCheck) {
			// 	browser.storage.sync.set({ "lastPlanCheck": currentDate });
			// } else {
			// 	browser.storage.sync.set({ "lastPlanCheck": currentDate });
			// 	checkKey(result.key);
			// }
			browser.storage.sync.set({ "lastPlanCheck": currentDate });
			checkKey(result.key);
		}
	});
}
checkPlanEveryDay()
function reloadOptionsPage() {
	browser.runtime.sendMessage({ message: "reloadPage" });
}
const multipleKeySchemaCheckKey =
{
	validKeyFound: false,
	urlSchema: [
	{
		url: 'https://license1.ocr.space/api/status?licensekey=',
		legacy: false
	},
	{
		url: 'https://ui.vision/xcopyfish/',
		legacy: true
	}
	]
};
function checkKey(keyData, singleEntity = multipleKeySchemaCheckKey.urlSchema[ 0 ], iteration = 0) {
	try {
		checkLicenseKey(keyData, singleEntity.url, singleEntity.legacy).then(function (result) {
			iteration++;
		}).catch((err) => {
			iteration++;
			// if error found and we have any entity left to verify then check..
			if (iteration < multipleKeySchemaCheckKey.urlSchema.length) {
				// clear old message and make space for other messages ...
				checkKey(keyData, multipleKeySchemaCheckKey.urlSchema[ iteration ], iteration);
			}

		});
		
	} catch (err) {

	}
}

function checkLicenseKey(keyData, urlApi = 'https://ui.vision/xcopyfish/', legacy = true) {
	return new Promise((resolve, reject) => {
		let key = keyData;
		let keyChar = key.substr(1, 9);
		if (key.length === 20) {
			if (key.charAt(1) === 'p') {
				let ApiUrl = legacy ? urlApi + keyChar + ".json" : urlApi + key.toUpperCase();
				fetch(ApiUrl, {
					method: "GET"
				})
				.then((response) => {
					if (response.ok) {
						return response.json();
					}
					return Promise.reject(response);
				})
				.then((data) => {
					if (legacy) {
						if (data.google_ocr_api_key === 'freeplan') {
              //key is invalid
              browser.storage.sync.set({ status: "Free Plan", ocrEngine: "OcrSpace", visualCopyOCRLang: "eng" });
              browser.storage.sync.remove("key");
              reloadOptionsPage()
              browser.runtime.openOptionsPage()
              browser.notifications.create({
              	type: 'basic',
              	iconUrl: 'images/copyfish-48.png',
              	title: "It seems your PRO/PRO+ subscription is expire",
              	message: `Copyfish will go back to the free mode. \n If you think this message is an error, please contact us at team@ocr.space`,
              	silent: true
              });
          } else {
          	          	browser.storage.sync.set({
          		status: 'PRO',
          		google_ocr_api_url: data.google_ocr_api_url,
          		google_ocr_api_key: data.google_ocr_api_key,
          	});
          }
          resolve(data);
      } else {
      	if (data && data.status && data.status == 'on') {
      		browser.storage.sync.set({
      			status: 'PRO',
      			google_ocr_api_url: data.data1a,
      			google_ocr_api_key: data.data1b,
      		});
      		resolve(data);
      	} else if (data && data.status && data.status == 'off') {
      		browser.storage.sync.set({ status: "Subscription expired", ocrEngine: "OcrSpace", visualCopyOCRLang: "eng" });
      		browser.storage.sync.remove("key");
      		reloadOptionsPage()
      		browser.runtime.openOptionsPage()
      		browser.notifications.create({
      			type: 'basic',
      			iconUrl: 'images/copyfish-48.png',
      			title: "It seems your PRO/PRO+ subscription is expire",
      			message: `Copyfish will go back to the free mode. \n If you think this message is an error, please contact us at team@ocr.space.com`
      		});
      		resolve(data); 
      	} else {
      		reject(data);
      	}
      }

  }).catch((res) => {
        if (res && res.status && res.status == 404 && legacy) { // if legacy api and key not found then reset to free
        	browser.storage.sync.set({ status: "Free Plan", ocrEngine: "OcrSpace", visualCopyOCRLang: "eng" });
        	browser.storage.sync.remove("key");
        	reloadOptionsPage()
        	browser.runtime.openOptionsPage()
        	browser.notifications.create({
        		type: 'basic',
        		iconUrl: 'images/copyfish-48.png',
        		title: "It seems your PRO/PRO+ subscription is expire",
        		message: `Copyfish will go back to the free mode. \n If you think this message is an error, please contact us at team@ocr.space.com`
        	});
        }
        // a http request failed occur. Wait for next round of check
        reject('Invalid key');

    });
} else if (key.charAt(1) === 't') {
	let ApiUrl = legacy ? urlApi + keyChar + ".json" : urlApi + key.toUpperCase();

	fetch(ApiUrl, {
		method: "GET"
	})
	.then((response) => {

		if (response.ok) {
			return response.json();
		}
		return Promise.reject(response);
	})
	.then((data) => {
		if (legacy) {
			if (data.google_ocr_api_key === 'freeplan') {
              //key is invalid
              browser.storage.sync.set({ status: "Free Plan", ocrEngine: "OcrSpace", visualCopyOCRLang: "eng" });
              browser.storage.sync.remove("key");
              reloadOptionsPage()
              browser.runtime.openOptionsPage()
              browser.notifications.create({
              	type: 'basic',
              	iconUrl: 'images/copyfish-48.png',
              	title: "It seems your PRO/PRO+ subscription is expire",
              	message: `Copyfish will go back to the free mode. \n If you think this message is an error, please contact us at team@ocr.space.com`
              });
          } else {
              browser.storage.sync.set({ key: key }); // set key if cleared in last failed attempt
              browser.storage.sync.set(
              {
              	status: 'PRO+',
              	google_ocr_api_url: data.google_ocr_api_url,
              	google_ocr_api_key: data.google_ocr_api_key,
              });
          }

      } else {
      	if (data && data.status && data.status == 'on') {
              browser.storage.sync.set({ key: key }); // set key if cleared in last failed attempt
              browser.storage.sync.set(
              {
              	status: 'PRO+',
              	google_ocr_api_url: data.data1a,
              	google_ocr_api_key: data.data1b,
              });
              resolve(data);
          } else if (data && data.status && data.status == 'off') {
          	browser.storage.sync.set({ status: "Subscription expired", ocrEngine: "OcrSpace", visualCopyOCRLang: "eng" });
          	browser.storage.sync.remove("key");
          	reloadOptionsPage()
          	browser.runtime.openOptionsPage()
          	browser.notifications.create({
          		type: 'basic',
          		iconUrl: 'images/copyfish-48.png',
          		title: "It seems your PRO/PRO+ subscription is expire",
          		message: `Copyfish will go back to the free mode. \n If you think this message is an error, please contact us at team@ocr.space.com`
          	});
              resolve(data); // don't ask parent to call the old api..
          } else {
          	reject(data);
          }
      }


  })
	.catch((res) => {
        if (res && res.status && res.status == 404 && legacy) { // if this is legacy method and key not found (404) in that case reset to free plan
        	browser.storage.sync.set({ status: "Free Plan", ocrEngine: "OcrSpace", visualCopyOCRLang: "eng" });
        	browser.storage.sync.remove("key");
        	reloadOptionsPage()
        	browser.runtime.openOptionsPage()
        	browser.notifications.create({
        		type: 'basic',
        		iconUrl: 'images/copyfish-48.png',
        		title: "It seems your PRO/PRO+ subscription is expire",
        		message: `Copyfish will go back to the free mode. \n If you think this message is an error, please contact us at team@ocr.space`
        	});
        }
        // a http request failed occur. Wait for next round of check
        // let the caller know so that key can be checked by another server..
        reject('Invalid key');
        
    });

} else {
		//if key is invalid
		browser.storage.sync.set({ status: "Free Plan", ocrEngine: "OcrSpace", visualCopyOCRLang: "eng" });
		browser.storage.sync.remove("key");
		reloadOptionsPage()
		browser.runtime.openOptionsPage()
		browser.notifications.create({
			type: 'basic',
			iconUrl: 'images/copyfish-48.png',
			title: "It seems your PRO/PRO+ subscription is expire",
			message: `Copyfish will go back to the free mode. \n If you think this message is an error, please contact us at team@ocr.space`
		});
		$dfd.reject('Invalid key');
	}
} else {
		//if key is invalid
		browser.storage.sync.set({ status: "Free Plan", ocrEngine: "OcrSpace", visualCopyOCRLang: "eng" });
		browser.storage.sync.remove("key");
		reloadOptionsPage()
		browser.runtime.openOptionsPage()
		browser.notifications.create({
			type: 'basic',
			iconUrl: 'images/copyfish-48.png',
			title: "It seems your PRO/PRO+ subscription is expire",
			message: `Copyfish will go back to the free mode. \n If you think this message is an error, please contact us at team@ocr.space`
		});
		reject('Invalid key');
	}
	
})
}

function checkKeyBack(keyData) {}


function captureScreen(beforeCb, afterCb, tabId) {

	if (errorConnect === false && fileaccessConnectError === false) {
		browser.tabs.sendMessage(tabId, {
			evt: 'getDevicePixelRatio'
		}, {}, (devicePixelRatio) => {
			void chrome.runtime.lastError; // suppress unchecked lastError warning if cs.js not loaded
			browser.storage.sync.get(null, function (items) {
				let ocrEngine = items.ocrEngine;

				beforeCb && typeof beforeCb == 'function' && beforeCb();
				let takeScreenshot = {
					command: "saveScreenshot",
					scale: devicePixelRatio
				};
				browser.runtime.sendNativeMessage(NMHOST, takeScreenshot, (response) => {
					if (chrome.runtime.lastError || !response) {
						browser.notifications.create({
							type: 'basic',
							iconUrl: 'images/copyfish-48.png',
							title: "Desktop capture",
							message: `Please install the Copyfish Desktop Screenshot module first`
						});
						afterCb && typeof afterCb == 'function' && afterCb();
						return;
					}
					let { file, result } = response;
					if (result) {
						if (file) {
							browser.tabs.create({
								url: browser.runtime.getURL('/screencapture.html')
							}, function (destTab) {
								setTimeout(() => {
									optionsTabId = destTab.id;
									imagepath = file;
									imageURI = "";
									params = {
										path: imagepath,
										rangeStart: 0
									}
									invokeAsync("get_file_size", params);
								}, 1000)
							});
						}
						afterCb && typeof afterCb == 'function' && afterCb();
						return;
					}
					browser.notifications.create({
						type: 'basic',
						iconUrl: 'images/copyfish-48.png',
						title: "Desktop capture",
						message: `Please install external Shutter program first`
					});
					openXmoduleInstallOption();
				});
			});
		});


	} else {
		browser.notifications.create({
			type: 'basic',
			iconUrl: 'images/copyfish-48.png',
			title: "Desktop capture",
			message: `Please install the Copyfish Desktop Screenshot module first`
		});
		tabId ? openNativeAppNotSupprotedDialog(tabId) : openXmoduleInstallOption();
	}

}

function loadDialogFile(tabId) {
	return new Promise((resolve, reject) => {
		isTabAvailable(tabId)
		.then(function () {
			resolve();
		})
		.catch((err) => {
			loadFiles(tabId)
			.then(function () {
				resolve();
			})
			.catch(() => {
				reject();
			});


		});


	});
}

function openNativeAppNotSupprotedDialog(tabId) {
	loadDialogFile(tabId).then(function (response) {
		setTimeout(function () {
			browser.tabs.sendMessage(tabId, {
				evt: 'show-message-dialog-native-app'
			}, {}, (response) => {
				if (!response) {
					openExternalDialogNotSupported();
				}
			});
		}, 1000);
	}, function (err) {
		//openXmoduleInstallOption();
		openExternalDialogNotSupported();
	});
}

function openExternalDialogNotSupported(forLoadingPopup, popupProp) {
	let url = "/message-dialog-special-page.html?forLoadingPopup=" + forLoadingPopup || '';
	let left;
	let top;
	let w = popupProp && popupProp.width || 520;
	let h = popupProp && popupProp.height || 360;
	try {
		left = (screen.width / 2) - (w / 2);
		top = (screen.height / 2) - (h / 2);
	}
	catch (err) {

	}
	let windowCrt = browser.windows.create({
		url: url,
		type: "popup",
		height: parseInt(h),
		width: parseInt(w),
		top: parseInt(top) || 200,
		left: parseInt(left) || 430,
		//allowScriptsToClose: true,
	});
	if (windowCrt && windowCrt.then) {
		windowCrt.then(function (info) {
		}, (err) => {
			openXmoduleInstallOption();
		});
	}
}

function openXmoduleInstallOption() {
	setTimeout(function () {
		browser.runtime.openOptionsPage(function () {
			setTimeout(function () {
				browser.runtime.sendMessage({ message: "showXmoduleOption" });
			}, 300)
		})
	}, 500)
}

// supports autotimeout
function isTabAvailable(tabId) {
	return new Promise(function (resolve, reject) {
		var _tabId = tabId;
		
		let isDefered=false;
		if (isFirefox) {
			browser.tabs.sendMessage(_tabId, {
				evt: 'isavailable'
			}).then(function (resp) {
				if (resp && resp.farewell === 'isavailable:OK') {
					isDefered=true;
					resolve();
				} else if (resp && resp.farewell === 'isavailable:FAIL') {
					isDefered=true;
					reject();
				}
				
			});
		} else {
			browser.tabs.sendMessage(_tabId, {
				evt: 'isavailable'
			}, function (resp) {
				
				if (resp && resp.farewell === 'isavailable:OK') {
					isDefered=true;
					resolve();
				} else if (resp && resp.farewell === 'isavailable:FAIL') {
					isDefered=true;
					reject();
				}
				
			});
		}
		setTimeout(function () {
			if (!isDefered) {
				reject();
			}
		}, TAB_AVAILABILITY_TIMEOUT);
		
	})
	
}
// ensure the config is available before doing anything else



const url = browser.runtime.getURL('config/config.json');

fetch(url)
    .then((response) => response.json()) //assuming file contains json
    .then((json) => initConfigJson(json));

    function initConfigJson(appConfig){
		/*
		 * Should ideally be a BST, but a tree for 3 nodes is overkill.
		 * The underlying structure can be converted to a BST in future if required. Since the methods exposed remain the
		 * same, side effects should be near zero
		 */
		 appConfigSettings = appConfig;
		 browser.contextMenus.create({
		 	contexts: [ 'action' ],
		 	title: 'Get image from clipboard',
		 	id: 'clipboard_image'
		 }, () => chrome.runtime.lastError);


		 browser.contextMenus.onClicked.addListener(function (info, tab) {
		 	if (info.menuItemId === "clipboard_image") {
		 		captureClipboardImage(info, tab)
		 	}
		 	if (info.menuItemId === "get-txt-from-img") {
		 		activate(tab, (tabId) => getTextFromImage(info.srcUrl, tabId))
		 	}
		 })

		 function checkValidImgBase64(s) {
		 	let regex = /^\s*data:([a-z]+\/[a-z]+(;[a-z\-]+\=[a-z\-]+)?)?(;base64)?,[a-z0-9\!\$\&\'\,\(\)\*\+\,\;\=\-\.\_\~\:\@\/\?\%\s]*\s*$/i;
		 	return s.match(regex);
		 }

		 function toDataURL(url) {
		 	return new Promise(function (resolve, reject) {
		 		(async () => {
		 			const response = await fetch(url)
		 			const imageBlob = await response.blob()
		 			const reader = new FileReader();
		 			reader.readAsDataURL(imageBlob);
		 			reader.onloadend = () => {
		 				const base64data = reader.result;
		 				resolve(base64data);
		 			}
		 		})()

		 	})
		 }

		 function captureClipboardImage(info, tab) {
		 	try {
		 		if (isFirefoxBrowser) {
		 			var sendClipboardMsg = function (tabId) {
		 				browser.tabs.sendMessage(tabId, { evt: 'captureClipboard' });
		 			};
		 			isTabAvailable(tab.id)
		 			.then(function () {
		 				sendClipboardMsg(tab.id);
		 			})
		 			.catch(function () {
		 				loadFiles(tab.id).then(function () {
		 					sendClipboardMsg(tab.id);
		 				});
		 			});
		 			return;
		 		}

					isTabAvailable(tab.id)
					.then(function () {
						getImage(tab.id);
						return;
					})
					.catch((err) => {
						loadFiles(tab.id)
						.then(function () {
							getImage(tab.id);
							return;

						})
						.catch(() => {

						});


					});


					let createTabCallback = function (destTab, dataUri) {
						setTimeout(() => {
							optionsTabId = destTab.id;
							browser.tabs.sendMessage(optionsTabId, {
								evt: 'desktopcaptureData',
								result: dataUri,
								ocrText: '',
								overlayInfo: '',
								forExternalTab: 0,
								translatedTextIfAny: '',
								currentZoomLevel: 0,
							});
						}, 1000);
					};



					function getImage(tabId){
						browser.tabs.sendMessage(tabId, {
							evt: 'captureClipboardChrome',
							data:''	
						},function (src) {
							if (!src || !src[ 1 ]) {
								showWarningMessge(tabId, 'No image in clipboard');
								return;
							}
							let checkValidImage = checkValidImgBase64(src[ 1 ]);
							if (!checkValidImage && src[ 1 ]) {
								toDataURL(src[ 1 ]).then((res) => {
									browser.tabs.create({
										url: browser.runtime.getURL('/screencapture.html')
									}, (destTab) => createTabCallback(destTab, res));
								}, (err) => {
									showWarningMessge(tabId, 'No image in clipboard');
								});
								return;
							}
							else if (!checkValidImage) {
							//alert('No image in clipboard');
							showWarningMessge(tabId, 'No image in clipboard');
							return;
						}
						browser.tabs.create({
							url: browser.runtime.getURL('/screencapture.html')
						}, (destTab) => createTabCallback(destTab, src[ 1 ]));


					});


					}

					

				}catch (err) {
					console.log(err)
				}

			}



			function showWarningMessge(tabId, message) {
				if (!tabId) {
					alert(message);
					return;
				}
				loadDialogFile(tabId).then(function (response) {
					let promiseSendMsg = browser.tabs.sendMessage(tabId, {
						evt: 'show-warning',
						data: message || ''
					}, {}, function (response) {
						console.log(response);
						if (!response) {
							function warningAlert(message) {
								alert(message);
							}

							chrome.scripting.executeScript({
								target: {tabId: tabId},
								func: warningAlert,
								args: [message],
							});
						}
					});
				}, function (err) {
				});
			}

		// disableIcon();
		// browser.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
		// 	if(changeInfo && changeInfo.status && changeInfo.status=='complete')
		// 		enableIcon(tabId);
		// });
		browser.storage.sync.get({
			visualCopyOCRLang: '',
			visualCopyAutoTranslate: '',
			visualCopyOCRFontSize: '',
			visualCopySupportDicts: '',
			copyAfterProcess: '',
			copyType: '',
			visualCopyQuickSelectLangs: [],
			visualCopyTextOverlay: ''
		}, function (items) {
			var itemsToBeSet;
			browser.storage.sync.set({
				ocrEngine: 'OcrLmStudio',
				visualCopyOCRLang: [ 'auto', 'eng', 'chs' ].includes(items.visualCopyOCRLang) ? items.visualCopyOCRLang : 'eng'
			});
			if (!items.visualCopyOCRLang) {
				// first run of the extension, set everything
				browser.storage.sync.set(appConfig.defaults, function () { });
			} else {
				// if any of these fields return '', they have not been set yet.
				itemsToBeSet = {};

				Object.entries(items).forEach(entry => {
					const [k, item] = entry;
					if (item === '') {
						itemsToBeSet[ k ] = appConfig.defaults[ k ];
					}

				});

				
				if (Object.keys(itemsToBeSet).length) {
					browser.storage.sync.set(itemsToBeSet, function () { });
				}
			}
		});

		//if browser action on click is desktop capture set green icon
		const changeIcon = (url, tabId) => {
			if (isUpdated) {
				return setBadge('New', tabId);
			}
			if (url && (/^moz\-extension\/\//.test(url) || /^about:/.test(url) || /^https:\/\/addons\.mozilla\.org\//.test(url)) || (/^chrome\-extension:\/\//.test(url) || /^chrome:\/\//.test(url) || /^https:\/\/chrome\.google\.com\/webstore\//.test(url))) {
				browser.action.setIcon({
					'path': {
						"16": "images/copyfish-16.png",
						"32": "images/copyfish-32.png",
						"48": "images/copyfish-48.png",
						"128": "images/copyfish-128.png"
					},
					tabId
				});
				//setBadge('Desk',tabId);
			}
			else {
				setBadge('', tabId);
			}
		};
		browser.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
			if (changeInfo && changeInfo.status && changeInfo.status == 'complete') {
				// if ((!tab || !tab.url) && intialTab == tabId) {
				// 	return setBadge('Desk', tabId);
				// }
				changeIcon(tab.url, tab.id);
				enableIcon(tabId);
			}
		});

		browser.tabs.onActivated.addListener(function (activeInfo) {
			// how to fetch tab url using activeInfo.tabid
			browser.tabs.get(activeInfo.tabId, function (tab) {
				// if (!tab.url && intialTab == activeInfo.tabId) {
				// 	return setBadge('Desk', activeInfo.tabId);
				// }
				tab && changeIcon(tab.url || '', activeInfo.tabId);
			});
		});
		chrome.commands.onCommand.addListener(async (command,tab) => {
			console.log(`Command "${command}" triggered`);
			if (tab == null) {
				tab = await activeTabInfo(); 
			}
			if (command =="desktop-text-capture-instant") {
				captureScreen(() => {
					setBadge('Desk', tab.id);
				}, () => {
					setBadge('', tab.id);
				}, tab.id || '')
			}
			if (command =="desktop-text-capture-3s-delay") {
				let interval = 0;
				let intr;
				intr = setInterval(function () {
					interval++;
					setBadge(interval.toString(), tab.id);
					if (interval >= 4) {
						// cancel interval
						setBadge('', tab.id);
						clearInterval(intr);
						captureScreen(() => {
							setBadge('Desk', tab.id);
						}, () => {
							setBadge('', tab.id);
						}, tab.id || '');
					}
				}, 1000);

			}
			if (command =="get-image-from-clipboard") {
				captureClipboardImage(tab, tab);
			}
		});

		browser.action.onClicked.addListener(
			function (tab) {
				onActionClcik(tab);
			});
		const activeTabInfo = () =>{
			return new Promise(function (resolve, reject) {
				chrome.tabs.query({currentWindow: true, active: true}, function(tabs){
   					 resolve(tabs[0]);
				})
		})
		}
		const onActionClcik = (tab) => {
			const url = tab.url || !1;
			if (url && (/^moz\-extension\/\//.test(url) || /^about:/.test(url) || /^https:\/\/addons\.mozilla\.org\//.test(url)) || (/^chrome\-extension:\/\//.test(url) || /^chrome:\/\//.test(url) || /^https:\/\/chrome\.google\.com\/webstore\//.test(url))) {
				if (isUpdated) {
					activate(tab);
					return;
				}
				captureScreen(() => {
					setBadge('Desk', tab.id);
				}, () => {
					setBadge('', tab.id);
				}, tab.id || '');
			} else {
				if (isUpdated) {
					activate(tab);
					return;
				}
				browser.storage.sync.get({ ocrEngine: '',useDefaultDesktopOcr: false }, function (result) {
					try {
							if (result && result.useDefaultDesktopOcr ) { // if forecly useDesktopOcr
								captureScreen(() => {
									setBadge('Desk', tab.id);
								}, () => {
									setBadge('', tab.id);
								}, tab.id || '');
							} else {
								activate(tab);
							}
						}
						catch (err) {
							activate(tab);
						}

					});
			}
		}
		const toDataUrl = (url) => {
			return new Promise((resolve, reject) => {
				fetch(url)
				.then(response => {
					if (!response.ok) {
						throw new Error('Failed to fetch image: HTTP ' + response.status);
					}
					return response.blob();
				})
				.then(imageBlob => {
					const reader = new FileReader();
					reader.onloadend = () => resolve(reader.result);
					reader.onerror = () => reject(new Error('Failed to read image data'));
					reader.readAsDataURL(imageBlob);
				})
				.catch(err => reject(err));
			});
		}
		browser.contextMenus.create({
			"title": "Copyfish Get Text From Image",
			"contexts": [ "image" ],
			"id":"get-txt-from-img"

		});
		const sendImageForParse = (tabId, dataUri) => {
			browser.tabs.sendMessage(tabId, {
				evt: 'image_for_parse',
				data: dataUri
			});
		};
		const getTextFromImage = async (srcUrl, tabId) => {
			try {
				let dataUri = srcUrl;
				// If it's an external URL, fetch and convert to data URL.
				// Extension pages have host permissions to fetch directly.
				if (/^https?:\/\//i.test(srcUrl)) {
					dataUri = await toDataUrl(srcUrl);
				}
				// Ensure content script is loaded, then send the image.
				isTabAvailable(tabId)
				.then(() => {
					sendImageForParse(tabId, dataUri);
				})
				.catch(() => {
					// Content script not loaded — inject files first.
					loadFiles(tabId)
					.then(() => {
						sendImageForParse(tabId, dataUri);
					})
					.catch(err => {
						console.error('Copyfish: Failed to load content script', err);
						showWarningMessge(tabId, 'Copyfish: Cannot access this page. Try refreshing the page.');
					});
				});
			} catch (err) {
				console.error('Copyfish: Failed to get text from image', err);
				showWarningMessge(tabId, 'Copyfish: Failed to load image. ' + (err.message || err));
			}
		}
		function activate(tab, callback = false) {
			browser.tabs.sendMessage(tab.id, {
				evt: 'disableselection'
			});
			if (isUpdated && !callback) {
				browser.tabs.create({
					url: "https://ocr.space/copyfish/whatsnew?b=chrome"
				});
				isUpdated = false;
				updateIcons();
				return;
			}


			isTabAvailable(tab.id)
			.then(function () {
				browser.tabs.sendMessage(tab.id, {
					evt: 'enableselection'
				});
				if (typeof callback === 'function') callback(tab.id);
			})
			.catch((err) => {
				loadFiles(tab.id)
				.then(function () {
					isTabAvailable(tab.id)
					.then(function () {
						
						browser.tabs.sendMessage(tab.id, {
							evt: 'enableselection'
						});
						if (typeof callback === 'function') callback(tab.id);
						
					})
					.catch((e) => {
						console.log(e)
						openExternalDialogNotSupported('on', { height: 286 });
						enableIcon(tab.id);

					});


					
				})
				.catch(() => {
					let wantScreenCapture = confirm(browser.i18n.getMessage('captureError'));
					if (wantScreenCapture === true) {
						captureScreen();
					}
					enableIcon(tab.id);
				});
				
				
			});

			
			
		}


		browser.runtime.onMessage.addListener(function (request, sender, sendResponse) {
			var tab = sender.tab;
			var copyDiv;
			var overlayInfo;
			var imgDataURI;
			if (request.evt === 'fileaccessGetVersion') {
				getFileAccessVersion();
				return;
			} else if (request.evt === 'fileaccessTest') {
				testFileAccess();
				return;
			} else if (request.evt === 'lmStudioListModels') {
				getLmStudioSettings(request.settings || {})
				.then(settings => LmStudioOcr.listModels(settings))
				.then(models => sendResponse({ result: true, models: models }))
				.catch(error => sendResponse({ result: false, error: String(error.message || error) }));
				return true;
			} else if (request.evt === 'lmStudioOcr') {
				getLmStudioSettings()
				.then(settings => LmStudioOcr.recognize(settings, request.imageDataUrl, request.ocrLang))
				.then(text => sendResponse({
					result: {
						ParsedResults: [{ ParsedText: text, TextOverlay: null }],
						OCRExitCode: 1,
						IsErroredOnProcessing: false
					}
				}))
				.catch(error => sendResponse({ result: false, error: String(error.message || error) }));
				return true;
			}
			if (!tab) {
				return false;
			}
			if (request.evt === 'checkDesktopCaptureSoftware') {
				sendResponse(!errorConnect && !fileaccessConnectError)
			} else if (request.evt === 'captureScreen') {
				if (tab && tab.id) {
					captureScreen(() => {
						setBadge('Desk', tab.id);
					}, () => {
						setBadge('', tab.id);
					}, tab.id || '')
				}
				else {
					captureScreen();
				}
			} else if (request.evt === '_bootStrapResources') {
				(async()=>{
					let config = await fetchLocalFiles(browser.runtime.getURL('config/config.json'));
					let html = await fetchLocalFiles(browser.runtime.getURL('/dialog.html'));
					sendResponse({'config':config,'htmlStr':html});
				})();
				return true
			}
			else if (request.evt === '_bootStrapMessageDialog') {
				(async()=>{
					let html = await fetchLocalFiles(browser.runtime.getURL('/message-dialog.html'));
					sendResponse({'htmlStr':html});
				})();
				return true
			}
			else if (request.evt === 'ready') {
				enableIcon(tab.id);
				sendResponse({
					farewell: 'ready:OK'
				});
				return true;
			} else if (request.evt === 'checkKey') {
				checkPlanEveryDay();
			} else if (request.evt === 'activate') {
				activate(tab);
			} else if (request.evt === 'capture-screen') {
				browser.tabs.captureVisibleTab(function (dataURL) {
					browser.tabs.getZoom(tab.id, function (zf) {
						sendResponse({
							dataURL: dataURL,
							zf: zf
						});
					});
				});
				return true;
			} else if (request.evt === 'capture-done') {
				enableIcon(tab.id);
				sendResponse({
					farewell: 'capture-done:OK'
				});
			} else if (request.evt === 'copy') {
				if (isFirefoxBrowser) {
					browser.tabs.query({
						currentWindow: true,
						active: true
						// Select active tab of the current window
					}, function (tab) {
						browser.tabs.sendMessage(
							// Send a message to the content script
							tab[ 0 ].id,
							{
								evt: 'copyToClipboard',
								data: request.text
							}
							);
					});
					return sendResponse({
						farewell: 'copy:OK'
					});
				}

			} else if (request.evt === 'open-settings') {
				browser.tabs.create({
					'url': browser.runtime.getURL('options.html')
				});
				sendResponse({
					farewell: 'open-settings:OK'
				});
			} else if (request.evt === 'translateDesktopCapturedImage') {
				browser.tabs.sendMessage(sender.tab.id, {
					evt: "translateCapturedImage",
					data: request.data || null,
					imagepath: request.imagepath || null,
					ocrText: request.ocrText || '',
					overlayInfo: request.overlayInfo || '',
					forExternalTab: request.forExternalTab || 0,
					translatedTextIfAny: request.translatedTextIfAny || '',
					currentZoomLevel: request.currentZoomLevel || 0,
				});
			} else if (request.evt === 'imageOcrInTab') {
				let tabCreated = browser.tabs.create({
					url: browser.runtime.getURL('/screencapture.html')
				}, function (destTab) {
					setTimeout(() => {
						optionsTabId = destTab.id;
						browser.tabs.sendMessage(optionsTabId, {
							evt: 'desktopcaptureData',
							result: request.data,
							ocrText: request.ocrText || '',
							overlayInfo: request.overlayInfo || '',
							forExternalTab: 1,
							translatedTextIfAny: request.translatedTextIfAny || '',
							currentZoomLevel: request.currentZoomLevel || 0,
						});
					}, 3000);
				});

			} else if (request.evt === 'show-overlay-tab') {
				// trap them props
				overlayInfo = request.overlayInfo;
				imgDataURI = request.imgDataURI;
				browser.tabs.create({
					url: browser.runtime.getURL('/overlay.html')
				}, function (destTab) {
					setTimeout(function () {
						if (isFirefox) {
							browser.tabs.sendMessage(destTab.id, {
								evt: 'init-overlay-tab',
								overlayInfo: overlayInfo,
								imgDataURI: imgDataURI,
								canWidth: request.canWidth,
								canHeight: request.canHeight
							}).then(function () {
								sendResponse({
									farewell: 'show-overlay-tab:OK'
								});
							});
						} else {
							browser.tabs.sendMessage(destTab.id, {
								evt: 'init-overlay-tab',
								overlayInfo: overlayInfo,
								imgDataURI: imgDataURI,
								canWidth: request.canWidth,
								canHeight: request.canHeight
							}, function () {
								sendResponse({
									farewell: 'show-overlay-tab:OK'
								});
							});
						}
					}, 300);
				});
				return true;
			} else if (request.evt == 'show-warning') {
				if (request.message) {
					if (isFirefoxBrowser) {
						let alertWarning = `alert('${request.message}');`
						browser.tabs.executeScript({ code: alertWarning });
					} else {
						alert(request.message);
					}
				}
			}
			else if (request.evt == 'open-window') {
				request.url && browser.tabs.create({ url: request.url });
			}
			else if (request.evt == "runContentScript") {
				let sendRes = () => {
					sendResponse({
						success: true
					})
				};
				loadFiles(tab.id).then(function () {
					sendRes();
				}, function (err) {

				});
			}
			else if (request.evt == "show-warning-message") {
				showWarningMessge(tab.id, request.data && request.data.message);
			}
		});

}


function loadFiles(tabId) {
	var files = [ "styles/material.min.css", "styles/cs.css", "scripts/jquery.min.js", "scripts/material.min.js", "scripts/overlay.js", "scripts/cs.js" ];
	var result = Promise.resolve();
	files.forEach(function (file) {
		result = result.then(function () {
			if (/css$/.test(file)) {
				return insertCSS(tabId, file);
			} else {
				return executeScript(tabId, file);
			}
		});
	});
	return result;
}

function insertCSS(tabId, file) {
	return new Promise(function (resolve, reject) {
		browser.scripting.insertCSS({
			target: { tabId },
			files: [file]
		},function () {
			resolve();
		});
	});
}
function executeScript(tabId, file, initLoading) {
	return new Promise(function (resolve, reject) {
		browser.scripting.executeScript({
			files: [file],
			target: {
				allFrames: true,
				tabId: tabId
			}
		}, function () {
			resolve();
		});

	});
}


const invertSlashes = str => {
	let res = '';
	for(let i = 0; i < str.length; i++){
		if(str[i] !== '/'){
			res += str[i];
			continue;
		};
		res += '\\';
	};
	return res;
};


checkPlanEveryDay()
//
browser.runtime.onInstalled.addListener(function (object) {
	onInstallActiveTab();
	if (object.reason === browser.runtime.OnInstalledReason.INSTALL) {
		if (isFirefoxBrowser) {
			// if firefox then clear the already stored storage if any 
			try {
				browser.storage.sync.clear();
			}
			catch (err) {

			}
		}
		// Open page after installation
		browser.tabs.create({
			url: "https://ocr.space/copyfish/welcome?b=chrome"
		});
		updateIcons();
	} else if (object.reason === browser.runtime.OnInstalledReason.UPDATE) {
		// Update icon for all tabs
		isUpdated = true;
		updateIcons();
	}
});


//detect file access status
browser.extension.isAllowedFileSchemeAccess((status) => {
	browser.storage.sync.set({ fileAccessStatus: isFirefox ? true : status });
})
// Open page after uninstall
browser.runtime.setUninstallURL("https://ocr.space/copyfish/why?b=chrome");


