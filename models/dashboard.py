from datetime import datetime, timedelta
import json
import logging
import pytz
import uuid
import phonenumbers
from odoo import models, fields, api, tools, _, SUPERUSER_ID
from odoo.exceptions import ValidationError
from odoo.tools import DEFAULT_SERVER_DATETIME_FORMAT as DATETIME_FORMAT
from .settings import debug
from ast import literal_eval
from odoo.osv import expression

logger = logging.getLogger(__name__)



class Dashboard(models.Model):
    _name = 'asterisk_plus.dashboard'
    _description = "Asterisk Dashboard"
    _rec_name = "name"
    _order = 'sequence,id'
    
    def get_default_action(self):
        """Function to get values from dashboard if action_id is true return
        id else return false"""
        action_id = self.env.ref(
            'asterisk_plus.action_owl_asterisk_dashboard')
        if action_id:
            return action_id.id
        else:
            return False

    name = fields.Char(string="Name", help='Name of the block')
    sequence = fields.Integer(string="Sequence", default=10)
    fa_icon = fields.Char(string="Icon", help="Add icon for tile")
    operation = fields.Selection(
        selection=[("sum", "Sum"), ("avg", "Average"), ("count", "Count")],
        string="Operation",
        help='Tile Operation that needs to bring values for tile',
        required=True)
    graph_type = fields.Selection(
        selection=[("bar", "Bar"), ("radar", "Radar"), ("pie", "Pie"),
                   ("polarArea", "polarArea"), ("line", "Line"),
                   ("doughnut", "Doughnut")],
        string="Chart Type", help='Type of Chart')
    measured_field_id = fields.Many2one("ir.model.fields",
                                        string="Measured Field",
                                        help="Select the Measured",
                                        create=False)
    client_action_id = fields.Many2one('ir.actions.client',
                                       string="Client action",
                                       default=get_default_action,
                                       help="Client action")
    
    type = fields.Selection(
        selection=[("graph", "Chart"), ("tile", "Tile")], string="Type",
        help='Type of Block ie, Chart or Tile')
    x_axis = fields.Char(string="X-Axis", help="Chart X-axis")
    y_axis = fields.Char(string="Y-Axis", help="Chart Y-axis")
    x_pos = fields.Integer(string="X-Position", help="Chart X-axis position")
    y_pos = fields.Integer(string="X-Position", help="Chart Y-axis position")
    height = fields.Integer(string="height", help="Chart height")
    width = fields.Integer(string="width", help="Chart width")
    group_by_id = fields.Many2one("ir.model.fields", store=True,
                                  string="Group by(Y-Axis)",
                                  help='Field value for Y-Axis', create=False)
    tile_color = fields.Char(string="Tile Color", help='Primary Color of Tile')
    text_color = fields.Char(string="Text Color", help='Text Color of Tile',
                             default='#FFFFFF')
    val_color = fields.Char(string="Value Color", help='Value Color of Tile',
                            default='#FFFFFF')
    fa_color = fields.Char(string="Icon Color", help='Icon Color of Tile')
    filter = fields.Char(string="Filter", help="Add filter")
    model_id = fields.Many2one('ir.model', string='Model',
                               help="Select the module name")
    model_name = fields.Char(related='model_id.model', string="Model Name",
                             help="Added model_id model")
    edit_mode = fields.Boolean(string="Edit Mode",
                               help="Enable to edit chart and tile",
                               default=False, invisible=True)
    is_active = fields.Boolean(string="Is Active",default=True, help="Enable to Show chart and tile in Dashboard",)


    def get_dashboard_vals(self,action_id,start_date=None, end_date=None):
        print(start_date,end_date)
        block_id = []
        for rec in self.env['asterisk_plus.dashboard'].sudo().search([]):
            if rec.filter is False:
                rec.filter = "[]"

            filter_list = literal_eval(rec.filter)

            # Remove existing date filters if they exist
            filter_list = [filter_item for filter_item in filter_list if not (
                    isinstance(filter_item, tuple) and (filter_item[0] == 'started')or (filter_item[0] == 'create_date'))]

            if start_date and start_date != 'null':
                start_date_obj = datetime.strptime(start_date, '%Y-%m-%d')
                if (rec.model_name == 'asterisk_plus.call'):
                    filter_list.append(('started', '>=', start_date_obj.strftime('%Y-%m-%d')))
                elif (rec.model_name == 'asterisk_plus.user'):
                    pass
                else:
                    filter_list.append(
                    ('create_date', '>=', start_date_obj.strftime('%Y-%m-%d')))

            if end_date and end_date != 'null':
                end_date_obj = datetime.strptime(end_date, '%Y-%m-%d')
                if (rec.model_name == 'asterisk_plus.call'):
                    filter_list.append(('started', '<=', end_date_obj.strftime('%Y-%m-%d')))
                elif (rec.model_name == 'asterisk_plus.user'):
                    pass
                else:
                     filter_list.append(
                    ('create_date', '<=', end_date_obj.strftime('%Y-%m-%d')))
            #print(filter_list)
            rec.filter = repr(filter_list)

            vals = {'id': rec.id, 'name': rec.name, 'type': rec.type,
                    'graph_type': rec.graph_type, 'icon': rec.fa_icon,
                    'color': 'background-color: %s;' % rec.tile_color if rec.tile_color else '#1f6abb;',
                    'text_color': 'color: %s;' % rec.text_color if rec.text_color else '#FFFFFF;',
                    'val_color': 'color: %s;' % rec.val_color if rec.val_color else '#FFFFFF;',
                    'icon_color': 'color: %s;' % rec.tile_color if rec.tile_color else '#1f6abb;',
                    'x_pos': rec.x_pos, 'y_pos': rec.y_pos, 'measured_field_id': rec.measured_field_id,
                    'height': rec.height, 'filter': filter_list, 'model_id': rec.model_id, 'model_name': rec.model_name,
                    'width': rec.width , 'is_active': rec.is_active,'group_by_id': rec.group_by_id.name,
                    }
            domain = []
            if rec.filter:
                domain = expression.AND([literal_eval(rec.filter)])
            if rec.model_name:
                if rec.type == 'graph' and rec.model_id == rec.group_by_id.model_id:
                    m= self._cr.execute(self.env[rec.model_name].get_query(domain,
                                                                        rec.operation,
                                                                        rec.measured_field_id,
                                                                        group_by=rec.group_by_id))
                    records = self._cr.dictfetchall()
                    x_axis = []
                    for record in records:
                        if record.get('name') and type(
                                record.get('name')) == dict:
                            x_axis.append(record.get('name')[self._context.get(
                                'lang') or 'en_US'])
                        else:
                            x_axis.append(record.get(rec.group_by_id.name))
                    y_axis = []
                    for record in records:
                        y_axis.append(record.get('value'))
                    vals.update({'x_axis': x_axis, 'y_axis': y_axis})
                else:
                    self._cr.execute(self.env[rec.model_name].get_query(domain,
                                                                        rec.operation,
                                                                        rec.measured_field_id))
                    records = self._cr.dictfetchall()
                    magnitude = 0
                    total = records[0].get('value')
                    while abs(total) >= 1000:
                        magnitude += 1
                        total /= 1000.0
                    # add more suffixes if you need them
                    val = '%.0f%s' % (
                        total, ['', 'K', 'M', 'G', 'T', 'P'][magnitude])
                    records[0]['value'] = val
                    vals.update(records[0])
            block_id.append(vals)
        #print(block_id)
        return block_id
                
    @api.onchange('model_id')
    def _onchange_model_id(self):
        self.group_by_id = self.measured_field_id = self.filter = self.operation = ''

    def get_save_layout(self, act_id, grid_data_list):
        """Function fetch edited values while edit layout of the chart or tile
         and save values in a database"""
        for block in self.env['asterisk_plus.dashboard'].sudo().search(
                [('client_action_id', '=', int(act_id))]):
            for data in grid_data_list:
                if block['id'] == data['id']:
                    block.write({
                        'x_pos': int(data['x']),
                        'y_pos': int(data['y']),
                        'height': int(data['height']),
                        'width': int(data['width']),
                    })

    # def login_dashboard(self, exten=None):
    #     rec = self.env.ref('asterisk_plus.default_server')
    #     asterisk_user = self.env.user.asterisk_users.sudo().filtered(
    #         lambda x: x.server == rec)
    #     user = self.env['asterisk_plus.user'].sudo().search([
    #         ('id', '=', asterisk_user.id)], limit=1)
    #     if user.is_login:
    #         user.sudo().write({
    #             'is_login': False,
    #             'login_exten': None
    #         })
    #     else:
    #         user.sudo().write({
    #             'is_login': True,
    #             'login_exten': exten
    #         })
    
def get_query(self, args, operation, field, group_by=False,
              apply_ir_rules=False):
    """Dashboard block Query Creation"""
    query = self._where_calc(args)
    if apply_ir_rules:
        self._apply_ir_rules(query, 'read')
    if operation and field:
        data = 'COALESCE(%s("%s".%s),0) AS value' % (
            operation.upper(), self._table, field.name)
        join = ''
        group_by_str = ''
        if group_by:
            if group_by.ttype == 'many2one':
                relation_model = group_by.relation.replace('.', '_')
                join = 'INNER JOIN %s ON "%s".id = "%s".%s' % (
                    relation_model, relation_model, self._table, group_by.name)
                if relation_model == 'product_product':
                    additional_join = ' INNER JOIN product_template ON product_template.id = product_product.product_tmpl_id'
                    join = join + additional_join
                    relation_model = 'product_template'
                rec_name = self.env[group_by.relation]._rec_name_fallback()
                data = data + ',"%s".%s AS name' % (
                    relation_model, rec_name)
                group_by_str = ' Group by "%s".%s' % (relation_model, rec_name)
            else:
                data = data + ',"%s".%s' % (self._table, group_by.name)
                group_by_str = ' Group by "%s".%s' % (
                    self._table, str(group_by.name))
    else:
        data = '"%s".id' % self._table
    from_clause, where_clause, where_clause_params = query.get_sql()
    where_str = where_clause and (" WHERE %s" % where_clause) or ''
    query_str = 'SELECT %s FROM ' % data + from_clause + join + where_str + group_by_str

    def format_param(x):
        if not isinstance(x, tuple):
            return "'" + str(x) + "'"
        elif isinstance(x, tuple) and len(x) == 1:
            return "(" + str(x[0]) + ")"
        else:
            return str(x)

    exact_query = query_str % tuple(map(format_param, where_clause_params))
    return exact_query


models.BaseModel.get_query = get_query