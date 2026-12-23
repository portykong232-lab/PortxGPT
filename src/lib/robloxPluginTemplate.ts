export function buildRobloxPluginLua(baseUrl: string): string {
  const safeBase = baseUrl.replace(/\/+$/, '');
  return `--[[
  PortXGPT Studio Bridge Plugin (for Roblox Studio)
  1. Save this file as "PortXGPT_Bridge.lua" inside your Roblox Studio Plugins folder:
     - Windows: %LOCALAPPDATA%\\Roblox\\Plugins
     - Mac: ~/Documents/Roblox/Plugins
     (Make sure Windows does NOT add ".txt" at the end!)
  2. In Roblox Studio: Home > Game Settings > Security > turn ON "Allow HTTP Requests"
  3. Restart Roblox Studio, click the "PortXGPT" toolbar button, verify your Server URL,
     paste your Connection Code, and click Connect!
]]

local HttpService = game:GetService("HttpService")
local ChangeHistoryService = game:GetService("ChangeHistoryService")

local DEFAULT_SERVER_URL = "${safeBase}"
local POLL_INTERVAL = 2.5

-- Toolbar + Dock Widget
local toolbar = plugin:CreateToolbar("PortXGPT")
local toggleBtn = toolbar:CreateButton(
	"PortXGPT",
	"Connect to PortXGPT AI Scripter",
	"rbxassetid://6031280882"
)

local widgetInfo = DockWidgetPluginGuiInfo.new(
	Enum.InitialDockState.Right,
	false,
	false,
	340,
	440,
	270,
	320
)

local widget = plugin:CreateDockWidgetPluginGui("PortXGPT_StudioBridge", widgetInfo)
widget.Title = "PortXGPT Studio Bridge"

-- Modern dark purple-blue UI
local root = Instance.new("Frame")
root.Size = UDim2.fromScale(1, 1)
root.BackgroundColor3 = Color3.fromRGB(9, 11, 20)
root.BorderSizePixel = 0
root.Parent = widget

local padding = Instance.new("UIPadding")
padding.PaddingTop = UDim.new(0, 14)
padding.PaddingBottom = UDim.new(0, 14)
padding.PaddingLeft = UDim.new(0, 14)
padding.PaddingRight = UDim.new(0, 14)
padding.Parent = root

local layout = Instance.new("UIListLayout")
layout.Padding = UDim.new(0, 8)
layout.SortOrder = Enum.SortOrder.LayoutOrder
layout.Parent = root

local title = Instance.new("TextLabel")
title.LayoutOrder = 1
title.Size = UDim2.new(1, 0, 0, 22)
title.BackgroundTransparency = 1
title.Font = Enum.Font.GothamBold
title.Text = "PortXGPT Studio Bridge"
title.TextColor3 = Color3.fromRGB(240, 244, 255)
title.TextSize = 16
title.TextXAlignment = Enum.TextXAlignment.Left
title.Parent = root

local urlLabel = Instance.new("TextLabel")
urlLabel.LayoutOrder = 2
urlLabel.Size = UDim2.new(1, 0, 0, 14)
urlLabel.BackgroundTransparency = 1
urlLabel.Font = Enum.Font.GothamMedium
urlLabel.Text = "Published PortXGPT URL"
urlLabel.TextColor3 = Color3.fromRGB(150, 162, 196)
urlLabel.TextSize = 11
urlLabel.TextXAlignment = Enum.TextXAlignment.Left
urlLabel.Parent = root

local urlBox = Instance.new("TextBox")
urlBox.LayoutOrder = 3
urlBox.Size = UDim2.new(1, 0, 0, 32)
urlBox.BackgroundColor3 = Color3.fromRGB(17, 22, 41)
urlBox.BorderSizePixel = 0
urlBox.ClearTextOnFocus = false
urlBox.Font = Enum.Font.Code
urlBox.PlaceholderText = "https://your-published-portxgpt-url"
urlBox.PlaceholderColor3 = Color3.fromRGB(98, 111, 148)
urlBox.Text = plugin:GetSetting("PortXGPT_Url") or DEFAULT_SERVER_URL
urlBox.TextColor3 = Color3.fromRGB(190, 210, 255)
urlBox.TextSize = 11
urlBox.TextTruncate = Enum.TextTruncate.AtEnd
urlBox.Parent = root

local urlCorner = Instance.new("UICorner")
urlCorner.CornerRadius = UDim.new(0, 8)
urlCorner.Parent = urlBox

local urlStroke = Instance.new("UIStroke")
urlStroke.Color = Color3.fromRGB(48, 58, 96)
urlStroke.Thickness = 1
urlStroke.Parent = urlBox

local tokenLabel = Instance.new("TextLabel")
tokenLabel.LayoutOrder = 4
tokenLabel.Size = UDim2.new(1, 0, 0, 14)
tokenLabel.BackgroundTransparency = 1
tokenLabel.Font = Enum.Font.GothamMedium
tokenLabel.Text = "Connection Code"
tokenLabel.TextColor3 = Color3.fromRGB(150, 162, 196)
tokenLabel.TextSize = 11
tokenLabel.TextXAlignment = Enum.TextXAlignment.Left
tokenLabel.Parent = root

local tokenBox = Instance.new("TextBox")
tokenBox.LayoutOrder = 5
tokenBox.Size = UDim2.new(1, 0, 0, 34)
tokenBox.BackgroundColor3 = Color3.fromRGB(17, 22, 41)
tokenBox.BorderSizePixel = 0
tokenBox.ClearTextOnFocus = false
tokenBox.Font = Enum.Font.Code
tokenBox.PlaceholderText = "pxg_..."
tokenBox.PlaceholderColor3 = Color3.fromRGB(98, 111, 148)
tokenBox.Text = plugin:GetSetting("PortXGPT_Token") or ""
tokenBox.TextColor3 = Color3.fromRGB(235, 240, 255)
tokenBox.TextSize = 12
tokenBox.Parent = root

local tokenCorner = Instance.new("UICorner")
tokenCorner.CornerRadius = UDim.new(0, 8)
tokenCorner.Parent = tokenBox

local tokenStroke = Instance.new("UIStroke")
tokenStroke.Color = Color3.fromRGB(48, 58, 96)
tokenStroke.Thickness = 1
tokenStroke.Parent = tokenBox

local connectBtn = Instance.new("TextButton")
connectBtn.LayoutOrder = 6
connectBtn.Size = UDim2.new(1, 0, 0, 36)
connectBtn.BackgroundColor3 = Color3.fromRGB(109, 40, 217)
connectBtn.BorderSizePixel = 0
connectBtn.Font = Enum.Font.GothamSemibold
connectBtn.Text = "Connect"
connectBtn.TextColor3 = Color3.fromRGB(255, 255, 255)
connectBtn.TextSize = 13
connectBtn.Parent = root

local btnCorner = Instance.new("UICorner")
btnCorner.CornerRadius = UDim.new(0, 8)
btnCorner.Parent = connectBtn

local btnGrad = Instance.new("UIGradient")
btnGrad.Color = ColorSequence.new(Color3.fromRGB(109, 40, 217), Color3.fromRGB(37, 99, 235))
btnGrad.Parent = connectBtn

local statusLabel = Instance.new("TextLabel")
statusLabel.LayoutOrder = 7
statusLabel.Size = UDim2.new(1, 0, 0, 18)
statusLabel.BackgroundTransparency = 1
statusLabel.Font = Enum.Font.GothamMedium
statusLabel.Text = "Status: Disconnected"
statusLabel.TextColor3 = Color3.fromRGB(156, 168, 200)
statusLabel.TextSize = 12
statusLabel.TextXAlignment = Enum.TextXAlignment.Left
statusLabel.Parent = root

local logBox = Instance.new("TextLabel")
logBox.LayoutOrder = 8
logBox.Size = UDim2.new(1, 0, 1, -242)
logBox.BackgroundColor3 = Color3.fromRGB(13, 17, 32)
logBox.BorderSizePixel = 0
logBox.Font = Enum.Font.Code
logBox.Text = "Ready. Click Connect to test your link."
logBox.TextColor3 = Color3.fromRGB(178, 190, 224)
logBox.TextSize = 11
logBox.TextWrapped = true
logBox.TextXAlignment = Enum.TextXAlignment.Left
logBox.TextYAlignment = Enum.TextYAlignment.Top
logBox.Parent = root

local logPad = Instance.new("UIPadding")
logPad.PaddingTop = UDim.new(0, 8)
logPad.PaddingBottom = UDim.new(0, 8)
logPad.PaddingLeft = UDim.new(0, 8)
logPad.PaddingRight = UDim.new(0, 8)
logPad.Parent = logBox

local logCorner = Instance.new("UICorner")
logCorner.CornerRadius = UDim.new(0, 8)
logCorner.Parent = logBox

local logLines = {}
local function addLog(msg)
	table.insert(logLines, 1, "[" .. os.date("%H:%M:%S") .. "] " .. msg)
	if #logLines > 9 then
		table.remove(logLines)
	end
	logBox.Text = table.concat(logLines, "\\n")
end

local function setStatus(text, color)
	statusLabel.Text = "Status: " .. text
	statusLabel.TextColor3 = color
end

local function normalizeUrl(raw)
	local s = string.gsub(raw or "", "%s+", "")
	s = string.gsub(s, "/+$", "")
	return s
end

local function resolveTargetParent(serviceName)
	if serviceName == "StarterPlayerScripts" then
		local sp = game:GetService("StarterPlayer")
		return sp:FindFirstChildOfClass("StarterPlayerScripts") or sp
	elseif serviceName == "StarterCharacterScripts" then
		local sp = game:GetService("StarterPlayer")
		return sp:FindFirstChildOfClass("StarterCharacterScripts") or sp
	end
	local ok, svc = pcall(function()
		return game:GetService(serviceName)
	end)
	if ok and svc then
		return svc
	end
	return game:GetService("ServerScriptService")
end

local function insertScript(item)
	local className = item.scriptType
	if className ~= "Script" and className ~= "LocalScript" and className ~= "ModuleScript" then
		className = "Script"
	end
	local parent = resolveTargetParent(item.targetService or "ServerScriptService")
	local name = tostring(item.name or "PortXScript")

	ChangeHistoryService:SetWaypoint("Before PortXGPT Insert")
	local existing = parent:FindFirstChild(name)
	local instance
	if existing and existing.ClassName == className then
		instance = existing
	else
		instance = Instance.new(className)
		instance.Name = name
		instance.Parent = parent
	end
	instance.Source = tostring(item.source or "")
	ChangeHistoryService:SetWaypoint("After PortXGPT Insert")
	addLog("Inserted " .. className .. " '" .. name .. "' into " .. parent.Name)
end

local running = false
local loopToken = 0
local lastErrorKey = ""

local function logErrorOnce(key, message)
	if lastErrorKey ~= key then
		lastErrorKey = key
		addLog(message)
	end
end

local function startPolling(serverUrl, token)
	loopToken = loopToken + 1
	local myLoop = loopToken
	running = true
	lastErrorKey = ""
	local verifiedOnce = false

	connectBtn.Text = "Disconnect"
	setStatus("Connecting...", Color3.fromRGB(147, 197, 253))
	addLog("Testing " .. serverUrl .. " ...")

	task.spawn(function()
		while running and loopToken == myLoop do
			local ok, resp = pcall(function()
				return HttpService:RequestAsync({
					Url = serverUrl .. "/api/roblox/pull",
					Method = "GET",
					Headers = {
						["Authorization"] = "Bearer " .. token,
						["X-PortX-Token"] = token,
						["Accept"] = "application/json",
					},
				})
			end)

			if not running or loopToken ~= myLoop then
				break
			end

			if ok and type(resp) == "table" then
				local code = resp.StatusCode
				local body = tostring(resp.Body or "")
				if code == 200 then
					local parsedOk, data = pcall(function()
						return HttpService:JSONDecode(body)
					end)
					if parsedOk and type(data) == "table" and type(data.scripts) == "table" then
						lastErrorKey = ""
						setStatus("Connected", Color3.fromRGB(110, 231, 183))
						if not verifiedOnce then
							verifiedOnce = true
							addLog("Connected! Ready for scripts.")
						end
						for _, item in ipairs(data.scripts) do
							insertScript(item)
						end
					else
						setStatus("Private URL / Login Page", Color3.fromRGB(253, 224, 71))
						logErrorOnce(
							"html",
							"Server returned a webpage instead of JSON. Publish PortXGPT and paste your PUBLIC URL above (not the ais-dev preview URL)."
						)
					end
				elseif code == 401 then
					running = false
					connectBtn.Text = "Connect"
					setStatus("Invalid or expired code", Color3.fromRGB(252, 165, 165))
					addLog("Code rejected (401). Generate a new code in PortXGPT and paste it here.")
					break
				elseif code == 302 or code == 301 or code == 403 then
					setStatus("Blocked by login (HTTP " .. tostring(code) .. ")", Color3.fromRGB(253, 224, 71))
					logErrorOnce(
						"http_" .. tostring(code),
						"HTTP " .. tostring(code) .. ": URL is private. Publish PortXGPT and use your live public link instead of ais-dev preview."
					)
				else
					setStatus("Server error (HTTP " .. tostring(code) .. ")", Color3.fromRGB(252, 165, 165))
					logErrorOnce("http_" .. tostring(code), "HTTP " .. tostring(code) .. " from server.")
				end
			else
				local errText = tostring(resp)
				setStatus("Request failed", Color3.fromRGB(252, 165, 165))
				if string.find(string.lower(errText), "http requests are not enabled") then
					logErrorOnce("http_off", "Turn ON Game Settings > Security > Allow HTTP Requests.")
				else
					logErrorOnce("req_" .. errText, "Error: " .. errText)
				end
			end

			task.wait(POLL_INTERVAL)
		end
	end)
end

connectBtn.MouseButton1Click:Connect(function()
	if running then
		running = false
		loopToken = loopToken + 1
		connectBtn.Text = "Connect"
		setStatus("Disconnected", Color3.fromRGB(156, 168, 200))
		addLog("Disconnected.")
		return
	end

	local serverUrl = normalizeUrl(urlBox.Text)
	if not string.match(serverUrl, "^https?://") then
		setStatus("Enter a valid https:// URL", Color3.fromRGB(252, 165, 165))
		addLog("Server URL must start with https://")
		return
	end

	local token = string.gsub(tokenBox.Text or "", "%s+", "")
	if #token < 10 then
		setStatus("Paste a valid code first", Color3.fromRGB(252, 165, 165))
		addLog("Paste the pxg_... code from PortXGPT first.")
		return
	end

	plugin:SetSetting("PortXGPT_Url", serverUrl)
	plugin:SetSetting("PortXGPT_Token", token)
	startPolling(serverUrl, token)
end)

toggleBtn.Click:Connect(function()
	widget.Enabled = not widget.Enabled
end)
`;
}
