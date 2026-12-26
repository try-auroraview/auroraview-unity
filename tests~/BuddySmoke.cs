using System;
using System.IO;
using Newtonsoft.Json.Linq;
using UnityEngine;
using PackageInfo = UnityEditor.PackageManager.PackageInfo;

// Loaded only by the isolated batch fixture. It never saves or changes a scene.
public static class BuddySmoke
{
    private static JObject Read(string method)
    {
        var request = new JObject {
            ["type"] = "call", ["id"] = "probe", ["method"] = method, ["params"] = new JObject()
        };
        var response = JObject.Parse(DccMcpSceneTools.Dispatch(request.ToString()));
        if ((string)response["id"] != "probe")
            throw new InvalidOperationException("Unexpected RPC identifier");
        if (method == "unsupported.method") {
            if (response["ok"].Value<bool>() || (string)response["error"]["code"] != "dcc_mcp_error")
                throw new InvalidOperationException("The sample accepted an undeclared method");
            return null;
        }
        if (!response["ok"].Value<bool>() || !(response["result"] is JObject value))
            throw new InvalidOperationException(method + " did not return a result");
        return value;
    }

    public static void Run()
    {
        if (!Application.isBatchMode) throw new InvalidOperationException("Batch fixture only");
        var view = PackageInfo.FindForAssembly(typeof(AuroraView.Unity.AuroraViewWindow).Assembly);
        var buddy = PackageInfo.FindForAssembly(typeof(DccMcp.Unity.DccMcpCommands).Assembly);
        if (view.name != "com.auroraview.unity" || buddy.name != "com.dcc-mcp.unity")
            throw new InvalidOperationException("Unexpected UPM package identity");
        var project = Read("project.inspect");
        var root = Path.GetFullPath(Path.Combine(Application.dataPath, ".."));
        if (!String.Equals(Path.GetFullPath((string)project["project_path"]).TrimEnd('/', '\\'),
                           root.TrimEnd('/', '\\'), StringComparison.OrdinalIgnoreCase) ||
            (string)project["engine_version"] != Application.unityVersion)
            throw new InvalidOperationException("The response belongs to a different project");
        var assets = Read("editor.inspect_dirty_assets");
        if (!(assets["items"] is JArray items) || (int)assets["items_count"] != items.Count)
            throw new InvalidOperationException("Dirty asset count does not match the response");
        Read("unsupported.method");
        var receipt = new JObject {
            ["editor"] = Application.unityVersion, ["auroraview"] = view.version,
            ["buddy"] = buddy.version, ["project_verified"] = true, ["items_count"] = items.Count,
            ["undeclared_method_rejected"] = true
        };
        File.WriteAllText(Path.Combine(root, "receipt.json"), receipt.ToString());
    }
}
