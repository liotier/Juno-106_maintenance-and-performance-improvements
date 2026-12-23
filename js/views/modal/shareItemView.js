define([
    'backbone',
    'application',
    'backbone.modal',
    'hbs!tmpl/modal/shareItemView-tmpl'
    ],

    function(Backbone, App, BackboneModal, Template) {
        return BackboneModal.extend({

            initialize: function(data) {
                this.url = data.url;
                this.name = data.name;
            },

            template: Template,

            cancelEl:  '.js-close',

            serializeData: function() {
                return {
                    url: this.url,
                    name: this.name
                };
            },

            onShow: function() {
                // Backbone.Modal and the Marionette region each call onShow,
                // so unbind first: one click must copy once.
                this.$('.js-share').off('click.share').on('click.share', function() {
                    const url = this.url;
                    const copied = navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject(new Error('No Clipboard API'));
                    copied.then(function() {
                        this.$('.js-share').removeClass('fa-share-square').addClass('fa-check-square');
                    }.bind(this), function() {
                        // Clipboard refused (permission, or no secure context):
                        // offer the URL for copying by hand instead.
                        window.prompt('Copy your patch URL:', url);
                    });
                }.bind(this));
            },

            cancel: function() {}

        });
    });
