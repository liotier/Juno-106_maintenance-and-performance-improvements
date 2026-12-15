define([
    'backbone',
    'hbs!tmpl/item/unsupportedItemView-tmpl'
    ],
    
    function(Backbone, Template) {
        return Marionette.ItemView.extend({
            
            className: 'unsupported',

            template: Template,

            templateHelpers: function() {
                return {
                    width: screen.width,
                    height: screen.height
                };
            }
        });
    });