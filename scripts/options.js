window.browser = (function () {
  return window.msBrowser ||
  window.browser ||
  window.chrome;
})();

$(function () {
  var configSetting = {};
  let dialogOverlay = window.__copyFishHtmlDialog__;
  let $readyMsgDialog = _bootStrapMessageDialog()
  $.ajaxSetup({ cache: false });
  'use strict';
  let OPTIONS;
  function getScreenshotVersion() {
    createNMPromise("getVersion").
    then(result => {
      $('.status-box.xmodule-span span:first-of-type').text(`Installed (${result.version})`).css({ color: "#008000" });
      $('.status-box.xmodule-span a:first-of-type').text('Check for update');
    });
  }
  function _bootStrapMessageDialog() {
    let $dfd = $.Deferred();
    if ($('#cfish-popup-message-dialog').length) {
      $dfd.resolve();
      return $dfd;
    }
    //dialogOverlay && dialogOverlay.init();
    $.when(
      $.get(browser.runtime.getURL('/message-dialog.html')),
      
      ).done(function (messageDialogHtml) {
        $('body').append(messageDialogHtml);
        $dfd.resolve();
      })
      .fail(function (err) {
        $dfd.reject();
        logError('Failed to initialize', err);
      });

      return $dfd;
    }
    function testScreenshot() {
      createNMPromise("testScreenshot").
      then(result => {
        var resultText = $('.status-box.xmodule-span span:nth-of-type(2)');
        var enableLink = $('.status-box.xmodule-span a:nth-of-type(2)');
        var shutterText = $('#xmodule-shutter');
        if (result.result) {
          resultText.text('Enabled').css({ color: "#008000", opacity: 0 }).animate({ opacity: 1 }, 1000);
          enableLink.css({ display: "none" });
          shutterText.css({ display: "" });
        }
        else {
          resultText.text('Disabled').css({ color: "red", opacity: 0 }).animate({ opacity: 1 }, 1000);
          if (result.error === 'shutter') {
            enableLink.css({ display: "none" });
            shutterText.css({ display: "initial" });
          }
          else {
            enableLink.css({ display: "" });
            shutterText.css({ display: "" });
          }
        }
      }).
      catch(() => {
        $('.status-box.xmodule-span span:nth-of-type(2)').text('Disabled').css({ color: "red", opacity: 0 }).animate({ opacity: 1 }, 1000);
        $('.status-box.xmodule-span a:nth-of-type(2)').css({ display: "none" });
      });
    }
    $.getJSON(browser.runtime.getURL('config/config.json'))
    .done(function (appConfig) {
      var suppressSaves;
      var defaults = appConfig.defaults;
      var statusTimeout;
      var checkBoxes = {
        visualCopySupportDicts: [ '.popup-dicts', defaults.visualCopySupportDicts ],
        useDefaultDesktopOcr: [ '.usedesktop-ocr', defaults.useDefaultDesktopOcr ],
        copyAfterProcess: [ '.copy-auto', defaults.copyAfterProcess ],
        visualCopyTextOverlay: [ '.text-overlay', defaults.visualCopyTextOverlay ]
      };


      //free plan
      $('.show_status').each(function (index, el) {
        $(this).text(defaults.status);
      });

      var setChromeSyncStorage = function (obj) {
        browser.storage.sync.set(obj, function () {
          // Update status to let user know options were saved.
          $('.status-text').addClass('visible');
          clearTimeout(statusTimeout);
          statusTimeout = setTimeout(function () {
            $('.status-text').removeClass('visible');
          }, 5000);
        });
      };
      // fetch options while defaulting them when unavailable
      browser.storage.sync.get({
        visualCopyOCRLang: defaults.visualCopyOCRLang,
        visualCopyOCRFontSize: defaults.visualCopyOCRFontSize,
        visualCopySupportDicts: defaults.visualCopySupportDicts,
        useDefaultDesktopOcr: defaults.useDefaultDesktopOcr,
        copyAfterProcess: defaults.copyAfterProcess,
        copyType: defaults.copyType,
        visualCopyTextOverlay: 1, // make it default always on defaults.visualCopyTextOverlay,
        openGrabbingScreenHotkey: defaults.openGrabbingScreenHotkey,
        closePanelHotkey: defaults.closePanelHotkey,
        copyTextHotkey: defaults.copyTextHotkey,
        ocrEngine: defaults.ocrEngine,
        status: defaults.status,
        lmStudioBaseUrl: defaults.lmStudioBaseUrl,
        lmStudioModel: defaults.lmStudioModel,
        lmStudioPrompt: defaults.lmStudioPrompt,
        lmStudioMaxTokens: defaults.lmStudioMaxTokens,
      }, function (items) {

        items.visualCopyTextOverlay = 1;
        OPTIONS = items;
        $('#lm-studio-base-url').val(items.lmStudioBaseUrl);
        $('#lm-studio-model').val(items.lmStudioModel);
        $('#lm-studio-prompt').val(items.lmStudioPrompt);
        $('#lm-studio-max-tokens').val(items.lmStudioMaxTokens);
        browser.storage.local.get({ lmStudioApiKey: '' }, function (localItems) {
          $('#lm-studio-api-key').val(localItems.lmStudioApiKey);
        });
        $('#OcrLmStudio').click();
       if (items.status === 'PRO') {
        $('.show_status').each(function (index, el) {
          $(this).text(items.status);
        });
        $(".upgrade_status").show();
      } else if (items.status === 'PRO+') {

        $('.show_status').each(function (index, el) {
          $(this).text(items.status);
        });
        $(".upgrade_status").hide();
      } else if (items.status === 'Free Plan') {
          $(".upgrade_status").show();

        } else if (items.status === 'Subscription expired') {
          $(".upgrade_status").show();
          $('.show_status').each(function (index, el) {
            $(this).text(items.status);
          });
        }
        //radio buttons values
        $('#OcrLmStudio').attr('checked', 'checked').parent().addClass('is-checked');

        //copy options
        $(`.copy-options[value=${items.copyType}]`).attr('checked', 'checked').closest('label').addClass('is-checked');

        if (!items.copyAfterProcess) $('.copy-options').each((i, el) => $(el).prop('disabled', true).closest('label').addClass('is-disabled'));

        // don't persist any triggered changes
        suppressSaves = true;

        $('#ocr-fontsize').val(items.visualCopyOCRFontSize);
        /*set checkbox state(s)*/
        $.each(checkBoxes, function (key, value) {
          if ((!items[ key ] && $(value[ 0 ]).hasClass('is-checked')) ||
            (items[ key ] && !$(value[ 0 ]).hasClass('is-checked'))) {
            $('#switch-' + value[ 0 ].substr(1)).click();
        }
      });
        // hotkey
        $('#openHotkey').val(items.openGrabbingScreenHotkey);
        $('#closeHotkey').val(items.closePanelHotkey);
        $('#copyHotkey').val(items.copyTextHotkey);
        suppressSaves = false;
      });


  $('#lm-studio-test').click(function () {
    var $button = $(this);
    var $status = $('#lm-studio-status');
    $button.prop('disabled', true);
    $status.removeClass('success error').text('Connecting to LM Studio...');
    browser.runtime.sendMessage({
      evt: 'lmStudioListModels',
      settings: {
        baseUrl: $('#lm-studio-base-url').val(),
        model: $('#lm-studio-model').val(),
        prompt: $('#lm-studio-prompt').val(),
        maxTokens: $('#lm-studio-max-tokens').val(),
        apiKey: $('#lm-studio-api-key').val()
      }
    }).then(function (response) {
      if (!response || !response.result) {
        throw new Error(response && response.error || 'No response from the extension background worker.');
      }
      var $models = $('#lm-studio-models').empty();
      response.models.forEach(function (modelId) {
        $('<option>').attr('value', modelId).text(modelId).appendTo($models);
      });
      $status.addClass('success').text('Connected. ' + response.models.length + ' model(s) available. Select a vision-capable model; text-only and embedding models will not work.');
    }).catch(function (error) {
      $status.addClass('error').text(String(error.message || error));
    }).then(function () {
      $button.prop('disabled', false);
    });
  });

$('body')
.on('change', function (e) {
  var $target = $(e.target);

  if (suppressSaves) {
    return true;
  }
  if ($target.is('#lm-studio-base-url')) {
    setChromeSyncStorage({ lmStudioBaseUrl: $target.val().trim() });
  } else if ($target.is('#lm-studio-model')) {
    setChromeSyncStorage({ lmStudioModel: $target.val().trim() });
  } else if ($target.is('#lm-studio-prompt')) {
    setChromeSyncStorage({ lmStudioPrompt: $target.val() });
  } else if ($target.is('#lm-studio-max-tokens')) {
    setChromeSyncStorage({ lmStudioMaxTokens: Math.max(1, parseInt($target.val(), 10) || defaults.lmStudioMaxTokens) });
  } else if ($target.is('#lm-studio-api-key')) {
    browser.storage.local.set({ lmStudioApiKey: $target.val().trim() });
  } else if ($target.is('#input-lang')) {
    setChromeSyncStorage({
      visualCopyOCRLang: $('#input-lang').val()
    });
  } else if ($target.is('#ocr-fontsize')) {
    setChromeSyncStorage({
      visualCopyOCRFontSize: $target.val()
    });
  } else if ($target.is('#switch-popup-dicts')) {
    setChromeSyncStorage({
      visualCopySupportDicts: $target.parent().hasClass('is-checked')
    });
  }  else if ($target.is('#switch-usedesktop-ocr')) {
    setChromeSyncStorage({
      useDefaultDesktopOcr: $target.parent().hasClass('is-checked')
    });
  }else if ($target.is('#switch-copy-auto')) {
    let optionStatus = $target.parent().hasClass('is-checked')
    if (!optionStatus) $('.copy-options').each((i, el) => $(el).prop('disabled', true).closest('label').addClass('is-disabled'))
      else if (OPTIONS.status !== "PRO+") $('#copy_text').prop('disabled', false).closest('label').removeClass('is-disabled')
        else $('.copy-options').each((i, el) => $(el).prop('disabled', false).closest('label').removeClass('is-disabled'))

          setChromeSyncStorage({
            copyAfterProcess: optionStatus
          });
      } else if ($target.is('.copy-options')) {
        setChromeSyncStorage({
          copyType: $target.val()
        });
      } else if ($target.is('#switch-text-overlay')) {
        setChromeSyncStorage({
          visualCopyTextOverlay: $target.parent().hasClass('is-checked')
        });
      } else if ($target.is("#openHotkey")) {
        setChromeSyncStorage({
          openGrabbingScreenHotkey: +$target.val()
        });
      } else if ($target.is("#closeHotkey")) {
        setChromeSyncStorage({
          closePanelHotkey: +$target.val()
        });
      } else if ($target.is("#copyHotkey")) {
        setChromeSyncStorage({
          copyTextHotkey: +$target.val()
        });
      } else if ($target.is("#OcrLmStudio")) {
            $('.second-engine-text').remove();
            $('.input-language').removeClass('disabled-background');
            var lmStudioLanguages = [{ lang: 'auto', name: 'Auto-Detect', short: 'Auto' }].concat(appConfig.ocr_languages);
            var htmlStrArr = $(lmStudioLanguages).map(function (i, val) {
              return '<option value="' + val.lang + '">' + val.name + '</option>';
            });
            $('#input-lang').prop('disabled', false).html(htmlStrArr.toArray().join(' '));
            browser.storage.sync.get([ 'visualCopyOCRLang' ], function ({ visualCopyOCRLang }) {
              $('#input-lang').val(visualCopyOCRLang || 'auto');
              setChromeSyncStorage({
                ocrEngine: 'OcrLmStudio',
                visualCopyOCRLang: $('#input-lang').val() || 'auto'
              });
            });
      }
        })
        /*.on('click', '.btn-save', function() {
            var quickSelectLangs = [];
            browser.storage.sync.set({
                visualCopyOCRLang: $('#input-lang').val(),
                visualCopyOCRFontSize: $('#ocr-fontsize').val(),
                visualCopySupportDicts: $('.popup-dicts').hasClass('is-checked'),
                visualCopyQuickSelectLangs: quickSelectLangs,
                visualCopyTextOverlay: $('.text-overlay').hasClass('is-checked')
            }, function() {
                // Update status to let user know options were saved.
                $('.status-text').addClass('visible');
                setTimeout(function() {
                    $('.status-text').removeClass('visible');
                }, 5000);
            });
          })*/
          .on('click', '.btn-reset', function () {
            $('#input-lang').val(defaults.visualCopyOCRLang);
            $('#ocr-fontsize').val(defaults.visualCopyOCRFontSize);
            $.each(checkBoxes, function (key, value) {
              if ((!value[ 1 ] && $(value[ 0 ]).hasClass('is-checked')) ||
                (value[ 1 ] && !$(value[ 0 ]).hasClass('is-checked'))) {
                $('#switch-' + value[ 0 ].substr(1)).click();
            }
          });

          })
          .on('submit', 'form[name=mc-embedded-subscribe-form]', function (e) {
            var $this = $(this);
            var url = $this.attr('action') + "&" + $this.serialize();
            window.open(url);
            e.preventDefault();
          });
        });

  // check file access status
  browser.storage.sync.get([ 'fileAccessStatus' ], function (result) {
    const fileAccessStatus = result.fileAccessStatus;

    if (fileAccessStatus) {
      $('.file-access-status-done').css('display', 'block');
    } else if (!fileAccessStatus) {
      $('.file-access-status-error').css('display', 'block');
    }
  });
  //key checker
  $('.keyChecker_btn').click(function (event) {
    checkKey($('.keyChecker_input').val().toLowerCase());
  });

  //get xmodule version
  getScreenshotVersion();
  testScreenshot();
  browser.runtime.sendMessage({ evt: "fileaccessGetVersion" });
  browser.runtime.sendMessage({ evt: "fileaccessTest" });


  browser.runtime.onMessage.addListener(
    function (request, sender, sendResponse) {

      if (request.evt === "fileaccess_module_version") {
        console.log(request.version)
        if (request.version) {
          $('.status-box.fileaccess_module-span span:first-of-type').text(`Installed (${request.version})`).css({ color: "#008000" });
          $('.status-box.fileaccess_module-span a').text('Check for update');
          
        }
      } else if (request.evt === "fileaccess_module_test") {
        if (request.result) {
          $('.status-box.status-box.fileaccess_module-span span:nth-of-type(2)').text('Enabled').css({ color: "#008000", opacity: 0 }).
          animate({ opacity: 1 }, 1000);
        }
        else {
          $('.status-box.status-box.fileaccess_module-span span:nth-of-type(2)').text('Disabled').css({ color: "red", opacity: 0 }).
          animate({ opacity: 1 }, 1000);
        }
      } else if (request.evt === "not_installed") {

        alert(`status updated: not Installed`)

      } else if (request.message === 'showXmoduleOption') {
        let $target = $('#xmodule-item');
        $('html, body').stop().animate({
          'scrollTop': $target.offset().top - $(window).height() / 3
        }, 500, 'swing', function () {
          //lets add a div in the background
          $target.css({ border: '0 solid #ff0000' }).animate({
            borderWidth: 3
          }, 1200, function () {
            $target.animate({
              borderWidth: 0
            }, 600);
          });

        });
      }
      else if (request.message === 'reloadPage') {

        location.reload()
      }

    });

  $('#check-update-xmodule').click(() =>
    $('.status-box.xmodule-span span:nth-of-type(2)').text('Testing...').delay(500).queue(next => {
      testScreenshot();
      next();
    })
    );

  $('.status-box.xmodule-span a:nth-of-type(2)').click(e => {
    e.preventDefault();
    createNMPromise("enableScreenshot");
  });

  $('#check-update-fileaccess').click(() => {
    $('.status-box.fileaccess_module-span span:nth-of-type(2)').text('Testing...').delay(500).
    queue(next => {
      browser.runtime.sendMessage({ evt: "fileaccessTest" });
      next();
    });
  });

  const multipleKeySchema =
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
  function checkKey(keyData, singleEntity = multipleKeySchema.urlSchema[ 0 ], iteration = 0) {
    try {
      checkLicenseKey(keyData, singleEntity.url, singleEntity.legacy).done(function (result) {
        iteration++;
        //  console.log('first here');
      }).fail(function (err) {
        //    console.log(err, iteration);
        iteration++;
        // if error found and we have any entity left to verify then check..
        if (iteration < multipleKeySchema.urlSchema.length) {
          // clear old message and make space for other messages ...
          $('#status_msg').text("");
          checkKey(keyData, multipleKeySchema.urlSchema[ iteration ], iteration);
        }
      });
    } catch (err) {

    }
  }

  function checkLicenseKey(keyData, urlApi = 'https://ui.vision/xcopyfish/', legacy = true) {
    // const urlApi = 'https://ui.vision/xcopyfish/';
    let $dfd = $.Deferred();
    let key = keyData;
    let keyChar = key.substr(1, 9);
    if (key.length === 20) {
      if (key.charAt(1) === 'p') {
        $.get(legacy ? urlApi + keyChar + ".json" : urlApi + key.toUpperCase(), function (data, status, xhr) {
          if (xhr.status == 200) {
            const ifSuccessRes = function (key) {
              browser.storage.sync.set({ "key": key });
              browser.runtime.sendMessage({ evt: "checkKey" });
              if ($('.show_status').text() === 'PROPRO') {
                $('#status_msg').text("PRO plan already activated");
                setTimeout(function () {
                  $('#status_msg').text("");
                }, 3000);
              } else {
                $('.show_status').each(function (index, el) {
                  $(this).text('PRO');
                });

                $('.copy-options:not(#copy_text)').each((i, el) => $(el).prop('disabled', true).closest('label').addClass('is-disabled'))

                $('#status_msg_success').text("PRO plan activated");

                setTimeout(function () {
                  $('#status_msg_success').text("");
                }, 3000);
                let enable = $('#switch-auto-translate').parent().hasClass('is-checked');
                if (enable) {
                  $('#switch-auto-translate').click();
                }
                $('#switch-auto-translate').prop('disabled', true).closest('label').addClass('is-disabled');
                $(".upgrade_status").show();
                        /* Intnly commented*/
                // $.get(urlApi + keyChar + ".json", function (data, status, xhr) {
                //   browser.storage.sync.set({
                //     status: 'PRO',
                //     google_ocr_api_url: data.google_ocr_api_url,
                //     google_ocr_api_key: data.google_ocr_api_key
                //   });
                // });
              }
            }
            if (legacy) {
              ifSuccessRes(key);
              browser.storage.sync.set({
                status: 'PRO',
                google_ocr_api_url: data.google_ocr_api_url || '',
                google_ocr_api_key: data.google_ocr_api_key || ''
              });
              $('#copy_text').attr('checked', 'checked').closest('label').addClass('is-checked');
              $dfd.resolve(data);
            } else {
              if (data && data.status && data.status == 'on') {
                // valid key found.
                ifSuccessRes(key);
                browser.storage.sync.set({
                  status: 'PRO',
                  google_ocr_api_url: data.data1a || '',
                  google_ocr_api_key: data.data1b || ''
                });
                $('#copy_text').attr('checked', 'checked').closest('label').addClass('is-checked');
                $dfd.resolve(data);
              } else if (data && data.status && data.status == 'off') {
                browser.storage.sync.set({ "key": key });
                browser.runtime.sendMessage({ evt: "checkKey" });
                // invalid key or key not found...
                $('#status_msg').text("Subscription Expired");
                setTimeout(function () {
                  $('#status_msg').text("");
                }, 3000);
                $dfd.resolve(data);
              } else {
                // invalid key or key not found...
                $('#status_msg').text("Invalid key");
                setTimeout(function () {
                  $('#status_msg').text("");
                }, 3000);
                $dfd.reject(data);
              }
            }
          } else {
            $dfd.reject(data);
          }
        }).fail(function (data, status, xhr) {
          if ((data && data.status == 200) || !data) {
            $('#status_msg').text("Invalid key");
            setTimeout(function () {
              $('#status_msg').text("");
            }, 3000);
          } else if (data && data.status == 404) {
            $('#status_msg').text("Invalid key");
            //$('#status_msg').text("License server can not be reached. Please try again later");
            setTimeout(function () {
              $('#status_msg').text("");
            }, 3000);
          }
          $dfd.reject(data);
          // $.get(urlApi + "onlinetest.json", function (data) {

          // }).fail(function (data, status, xhr) {
          //   if (data.status == 200) {
          //     $('#status_msg').text("Invalid key");
          //     setTimeout(function () {
          //       $('#status_msg').text("");
          //     }, 3000);

          //   } else if (data.status == 404) {
          //     $('#status_msg').text("License server can not be reached. Please try again.");
          //     setTimeout(function () {
          //       $('#status_msg').text("");
          //     }, 3000);
          //   }

          // })

        });
        $('.keyChecker_input').val('');
      } else if (key.charAt(1) === 't') {
        $.get(legacy ? urlApi + keyChar + ".json" : urlApi + key.toUpperCase(), function (data, status, xhr) {
          if (xhr.status == 200) {
            const successFn = function (key) {
              browser.storage.sync.set({ "key": key });
              browser.runtime.sendMessage({ evt: "checkKey" });
              $('.show_status').each(function (index, el) {
                $(this).text('PRO+');
              });
              $('.copy-options').each((i, el) => $(el).prop('disabled', false).closest('label').removeClass('is-disabled'))
              $('#copy_text').attr('checked', 'checked').closest('label').addClass('is-checked');
              $('#switch-auto-translate').removeAttr('disabled').click().parents().removeClass('is-disabled');
              $('#status_msg_success').text("PRO+ plan activated");
              setTimeout(function () {
                $('#status_msg_success').text("");
              }, 3000);
              $(".upgrade_status").hide();
            }
            if (legacy) {
              $dfd.resolve(data);
              successFn(key);
              browser.storage.sync.set({
                status: 'PRO+',
                google_ocr_api_url: data.google_ocr_api_url || '',
                google_ocr_api_key: data.google_ocr_api_key || '',
              });

              /* temp disabled may be not required
              $.get(urlApi + keyChar + ".json", function (data, status, xhr) {
                browser.storage.sync.set({
                  status: 'PRO+',
                  google_ocr_api_url: data.google_ocr_api_url,
                  google_ocr_api_key: data.google_ocr_api_key,
                  });
              });
              */
            } else {
              // new api call
              if (data && data.status && data.status == 'on') {
                // valid key found.
                successFn(key);
                browser.storage.sync.set({
                  status: 'PRO+',
                  google_ocr_api_url: data.data1a || '',
                  google_ocr_api_key: data.data1b || '',
                });
              } else if (data && data.status && data.status == 'off') {
                browser.storage.sync.set({ "key": key });
                browser.runtime.sendMessage({ evt: "checkKey" });
                // invalid key or key not found...
                $('#status_msg').text("Subscription Expired");
                setTimeout(function () {
                  $('#status_msg').text("");
                }, 3000);
                $dfd.resolve(data);
              } else {
                // invalid key or key not found...
                $('#status_msg').text("Invalid key");
                setTimeout(function () {
                  $('#status_msg').text("");
                }, 3000);
                $dfd.reject(data);
              }
            }
          }
          else {
            $dfd.reject(data);
          }
        }).fail(function (data, status, xhr) {
          if ((data && data.status == 200) || !data) {
            $('#status_msg').text("Invalid key");
            setTimeout(function () {
              $('#status_msg').text("");
            }, 3000);
          } else if (data && data.status == 404) {
            $('#status_msg').text("Invalid key");
            //$('#status_msg').text("License server can not be reached. Please try again later");
            setTimeout(function () {
              $('#status_msg').text("");
            }, 3000);
          }
          // $.get(urlApi + "onlinetest.json", function (data) {

          // }).fail(function (data, status, xhr) {
          //   if (data.status == 200) {
          //     $('#status_msg').text("Invalid key");
          //     setTimeout(function () {
          //       $('#status_msg').text("");
          //     }, 3000);
          //   } else if (data.status == 404) {
          //     $('#status_msg').text("License server can not be reached. Please try again later");
          //     setTimeout(function () {
          //       $('#status_msg').text("");
          //     }, 3000);
          //   }

          // })
          $dfd.reject(data);
        });
        $('.keyChecker_input').val('');
      } else {
        $dfd.reject('invalid_key');
        $('#status_msg').text('Invalid key');
        setTimeout(function () {
          $('#status_msg').text("");
        }, 3000);
        $('.keyChecker_input').val('');
      }


    } else {
      //if key.length !== 15
      $dfd.reject('invalid_key');
      $('#status_msg').text('Invalid key');
      setTimeout(function () {
        $('#status_msg').text("");
      }, 3000);
    }
    return $dfd;
  }










  $('.keyChecker_input').keypress(function (e) {
    if (e.which == 13) { //Enter key pressed
      $('.keyChecker_btn').click(); //Trigger search button click event
    } else if (e.which == 32) {
      //disable space button
      return e.which !== 32;
    }
  });

  //check plan button code

  $('#check-status-btn').click(function (e) {
    browser.runtime.sendMessage({ evt: "checkKey" });
  })

  //trim text in past in password field
  $(document).on('paste', '.keyChecker_input', function (e) {
    e.preventDefault();
    // prevent copying action
    const text = e.originalEvent.clipboardData.getData('Text')
    let withoutSpaces = text.trim();

    $(this).val(withoutSpaces);

  });
  //trim text in drop in password field
  $(document).on('drop', '.keyChecker_input', function (e) {
    e.preventDefault();
    // prevent copying action
    const text = e.originalEvent.dataTransfer.getData('Text')
    let withoutSpaces = text.trim();

    $(this).val(withoutSpaces);

  });

$(document).on('click', '#manage-shortcuts', function (e) {
  e.preventDefault();
  var newURL = "chrome://extensions/configureCommands";
  chrome.tabs.create({ url: newURL });``
});
    
});
