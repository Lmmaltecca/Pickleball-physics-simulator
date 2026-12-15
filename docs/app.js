"use strict";

class PaddleCell {
  constructor(restitution, frictionCoeff, faceTwistAngleDeg) {
    this.restitution = restitution;
    this.frictionCoeff = frictionCoeff;
    this.faceTwistAngleDeg = faceTwistAngleDeg;
  }
}

class Paddle {
  constructor(lengthInches, widthInches, options) {
    if (lengthInches + widthInches > 24.0) {
      throw new Error("Paddle length plus width must not exceed 24.0 inches.");
    }

    this.lengthInches = lengthInches;
    this.widthInches = widthInches;
    this.coreMaterial = options.coreMaterial;
    this.coreThickness = options.coreThickness;
    this.faceSurface = options.faceSurface;
    this.dwellTimeFactor = this.coreThickness === "16mm" ? 1.18 : 0.94;
    this.faceGrid = [];
    this.restitution = this.getBaseRestitution();
    this.frictionCoeff = this.getBaseFriction();
    this.makeFaceGrid();
  }

  getSweetSpot() {
    return { row: 7, column: 3.5 };
  }

  getSwingWeightFactor() {
    return 1.0;
  }

  getTwistResistance() {
    return 1.0;
  }

  getBaseRestitution() {
    let restitution = this.coreMaterial === "Thermoformed" ? 0.86 : 0.81;
    if (this.coreThickness === "13mm") {
      restitution += 0.055;
    } else if (this.coreThickness === "14mm") {
      restitution += 0.035;
    } else {
      restitution -= 0.005;
    }
    if (this.faceSurface === "Fiberglass") {
      restitution += 0.025;
    }
    return restitution;
  }

  getBaseFriction() {
    if (this.faceSurface === "Raw Carbon Fiber") {
      return 0.82;
    }
    return 0.66;
  }

  makeFaceGrid() {
    let row;
    let column;
    let sweetSpot = this.getSweetSpot();

    for (row = 0; row < 16; row++) {
      this.faceGrid[row] = [];
      for (column = 0; column < 8; column++) {
        let rowDistance = Math.abs(row - sweetSpot.row) / 8;
        let columnDistance = Math.abs(column - sweetSpot.column) / 4;
        let verticalDecay = Math.max(0.57, 1 - rowDistance * 0.27);
        let horizontalDistance = Math.abs(column - sweetSpot.column);
        let horizontalMultiplier;
        let thicknessDecay = 1;
        let throatPenalty = row >= 13 ? 0.79 - (row - 13) * 0.055 : 1;
        let twistAngle;

        if (column < sweetSpot.column) {
          horizontalMultiplier = 1 - horizontalDistance * 0.055;
        } else {
          horizontalMultiplier = 1 - horizontalDistance * 0.075;
        }

        if (this.coreThickness === "13mm") {
          thicknessDecay = 1 - (rowDistance * rowDistance) * 0.33;
        } else if (this.coreThickness === "14mm") {
          thicknessDecay = 1 - (rowDistance * rowDistance) * 0.25;
        } else {
          thicknessDecay = 1 - (rowDistance * rowDistance) * 0.13;
        }

        twistAngle = (columnDistance * 13 + rowDistance * 5) / this.getTwistResistance();
        twistAngle *= column < sweetSpot.column ? -1.08 : 0.92;

        let cellRestitution = this.restitution * verticalDecay * horizontalMultiplier * thicknessDecay * throatPenalty;
        let cellFriction = this.frictionCoeff * (1 - columnDistance * 0.11) * (1 - rowDistance * 0.06);
        this.faceGrid[row][column] = new PaddleCell(cellRestitution, cellFriction, twistAngle);
      }
    }
  }
}

class ElongatedPaddle extends Paddle {
  constructor(options) {
    super(16.5, 7.5, options);
  }

  getSweetSpot() {
    return { row: 6, column: 3.6 };
  }

  getSwingWeightFactor() {
    return 1.12;
  }

  getTwistResistance() {
    return 0.86;
  }
}

class WideBodyPaddle extends Paddle {
  constructor(options) {
    super(15.75, 8.25, options);
  }

  getSweetSpot() {
    return { row: 8, column: 3.5 };
  }

  getSwingWeightFactor() {
    return 0.91;
  }

  getTwistResistance() {
    return 1.2;
  }
}

class HybridPaddle extends Paddle {
  constructor(options) {
    super(16.2, 7.8, options);
  }

  getSweetSpot() {
    return { row: 7, column: 3.4 };
  }

  getSwingWeightFactor() {
    return 1.0;
  }

  getTwistResistance() {
    return 1.05;
  }
}

class PlayerProfile {
  constructor(playStyle, swingSpeed, consistency) {
    this.playStyle = playStyle;
    this.swingSpeed = swingSpeed;
    this.consistency = consistency;
  }

  getHardwareAdvice(paddle, fitScore) {
    let advice;
    let shapeAdvice;

    if (this.playStyle === "Power Banger") {
      if (paddle.getSwingWeightFactor() >= 1.05 && paddle.coreThickness !== "16mm") {
        shapeAdvice = "Your higher swing weight and thinner core complement an aggressive drive game.";
      } else {
        shapeAdvice = "A 13–14mm core or elongated shape can add punch and reach to your drive game.";
      }
    } else if (this.playStyle === "Soft Dinker") {
      if (paddle.coreThickness === "16mm" && paddle.faceSurface === "Raw Carbon Fiber") {
        shapeAdvice = "The 16mm core and carbon face favor touch, dwell time, and controlled resets.";
      } else {
        shapeAdvice = "A 16mm core with raw carbon can add dwell time and control to your soft game.";
      }
    } else if (paddle.coreThickness === "16mm" && paddle.faceSurface === "Raw Carbon Fiber") {
      shapeAdvice = "Your balanced profile pairs well with a forgiving 16mm core and spin-friendly carbon.";
    } else {
      shapeAdvice = "A 16mm core and raw carbon face can round out power with touch and spin.";
    }

    if (fitScore >= 82) {
      advice = "Strong match. " + shapeAdvice;
    } else if (fitScore >= 65) {
      advice = "Good foundation. " + shapeAdvice;
    } else {
      advice = "Room to tune. " + shapeAdvice;
    }
    return advice;
  }
}

class SimulationEngine {
  constructor(player, paddle, shotType) {
    this.player = player;
    this.paddle = paddle;
    this.shotType = shotType;
  }

  runSimulation() {
    let results = [];
    let shotNumber;

    for (shotNumber = 0; shotNumber < 100; shotNumber++) {
      results.push(this.simulateShot());
    }
    return results;
  }

  simulateShot() {
    let impact = this.chooseImpact();
    let cell = this.paddle.faceGrid[impact.row][impact.column];
    let swingScatter = (Math.random() + Math.random() + Math.random() - 1.5) * (1 - this.player.consistency) * 13;
    let exitVelocity = this.player.swingSpeed * this.paddle.getSwingWeightFactor() * this.getShotSpeedFactor() + swingScatter;
    exitVelocity *= 0.82 + cell.restitution * 0.24;
    exitVelocity = Math.max(20, exitVelocity);

    let spin = this.getSpin(cell, exitVelocity);
    let angle = this.getLaunchAngle(impact, cell, exitVelocity, spin);
    let trajectory = this.simulateFlight(exitVelocity, spin, angle, cell);
    return {
      impactRow: impact.row,
      impactColumn: impact.column,
      exitVelocity: exitVelocity,
      spin: spin,
      trajectory: trajectory.points,
      outcome: trajectory.outcome,
      netHeight: trajectory.netHeight,
      landingX: trajectory.landingX
    };
  }

  chooseImpact() {
    let sweetSpot = this.paddle.getSweetSpot();
    let scatterScale = (1 - this.player.consistency) * 8 + 0.65;
    let rowOffset = (Math.random() + Math.random() + Math.random() - 1.5) * scatterScale;
    let columnOffset = (Math.random() + Math.random() + Math.random() - 1.5) * scatterScale * 0.68;
    let row = Math.round(sweetSpot.row + rowOffset);
    let column = Math.round(sweetSpot.column + columnOffset);

    if (row < 0) {
      row = 0;
    } else if (row > 15) {
      row = 15;
    }
    if (column < 0) {
      column = 0;
    } else if (column > 7) {
      column = 7;
    }
    return { row: row, column: column };
  }

  getSpin(cell, exitVelocity) {
    let baseSpin;
    if (this.shotType === "Topspin Drive") {
      baseSpin = 1800;
    } else if (this.shotType === "Third-Shot Drop") {
      baseSpin = 1150;
    } else {
      baseSpin = 780;
    }
    let surfaceFactor = this.paddle.faceSurface === "Raw Carbon Fiber" ? 1.2 : 0.92;
    let spin = (baseSpin + exitVelocity * 10) * surfaceFactor * cell.frictionCoeff * this.paddle.dwellTimeFactor;
    let spinDirection = this.shotType === "Kitchen Reset" ? -1 : 1;
    return spin * spinDirection;
  }

  getShotSpeedFactor() {
    if (this.shotType === "Topspin Drive") {
      return 0.93;
    } else if (this.shotType === "Third-Shot Drop") {
      return 0.82;
    }
    return 0.72;
  }

  getMinimumNetAngle(exitVelocityMph, spinRpm) {
    let speedFeetPerSecond = exitVelocityMph * 1.46667;
    let magnusDirection = this.shotType === "Kitchen Reset" ? 1 : -1;
    let magnusAcceleration = Math.min(1.7, Math.abs(spinRpm) * 0.00045) * magnusDirection;
    let angle;

    for (angle = 0; angle <= 45; angle += 0.1) {
      let angleRadians = angle * Math.PI / 180;
      let horizontalSpeed = speedFeetPerSecond * Math.cos(angleRadians);
      let timeToNet = 22 / horizontalSpeed;
      let netHeight = 2.55 + speedFeetPerSecond * Math.sin(angleRadians) * timeToNet;
      netHeight += 0.5 * (-32.174 + magnusAcceleration) * timeToNet * timeToNet;
      if (netHeight >= 2.833) {
        return angle;
      }
    }
    return 45;
  }

  getLaunchAngle(impact, cell, exitVelocity, spin) {
    let shotArcBonus;
    if (this.shotType === "Topspin Drive") {
      shotArcBonus = 0.3;
    } else if (this.shotType === "Third-Shot Drop") {
      shotArcBonus = 1.4;
    } else {
      shotArcBonus = 2.1;
    }
    let baseAngle = this.getMinimumNetAngle(exitVelocity, spin) + shotArcBonus;
    let verticalAdjustment = (this.paddle.getSweetSpot().row - impact.row) * 0.48;
    let twistAdjustment = cell.faceTwistAngleDeg * 0.035;
    let scatter = (Math.random() + Math.random() + Math.random() - 1.5) * (1 - this.player.consistency) * 22;
    return baseAngle + verticalAdjustment + twistAdjustment + scatter;
  }

  simulateFlight(exitVelocityMph, spinRpm, launchAngleDeg, cell) {
    let points = [];
    let speedFeetPerSecond = exitVelocityMph * 1.46667;
    let angleRadians = launchAngleDeg * Math.PI / 180;
    let velocityX = speedFeetPerSecond * Math.cos(angleRadians);
    let velocityY = speedFeetPerSecond * Math.sin(angleRadians);
    let positionX = 0;
    let positionY = 2.55;
    let previousX = positionX;
    let previousY = positionY;
    let time = 0;
    let netHeight = 0;
    let crossedNet = false;
    let outcome = "NET_FAULT";
    let dt = 0.01;
    let magnusDirection = this.shotType === "Kitchen Reset" ? 1 : -1;
    let magnusAcceleration = Math.min(1.7, Math.abs(spinRpm) * 0.00045) * magnusDirection;

    points.push({ x: positionX, y: positionY });
    while (positionY > 0 && positionX < 50 && time < 5) {
      previousX = positionX;
      previousY = positionY;
      positionX += velocityX * dt;
      positionY += velocityY * dt;
      velocityY += (-32.174 + magnusAcceleration) * dt;
      time += dt;
      points.push({ x: positionX, y: Math.max(0, positionY) });

      if (!crossedNet && previousX < 22 && positionX >= 22) {
        let crossingRatio = (22 - previousX) / (positionX - previousX);
        netHeight = previousY + (positionY - previousY) * crossingRatio;
        crossedNet = true;
      }
    }

    let landingX = positionX;
    if (!crossedNet || netHeight < 2.833) {
      outcome = "NET_FAULT";
    } else if (netHeight > 5.0) {
      outcome = "POP_UP";
    } else if (landingX > 44) {
      outcome = "OUT_LONG";
    } else {
      outcome = "IN_BOUNDS";
    }

    return {
      points: points,
      outcome: outcome,
      netHeight: netHeight,
      landingX: landingX
    };
  }

  countLongestInBoundsStreak(results, index) {
    if (index >= results.length) {
      return 0;
    }

    if (results[index].outcome === "IN_BOUNDS") {
      let streakLength = 0;
      let nextIndex = index;
      while (nextIndex < results.length && results[nextIndex].outcome === "IN_BOUNDS") {
        streakLength++;
        nextIndex++;
      }
      let laterStreak = this.countLongestInBoundsStreak(results, nextIndex);
      if (streakLength > laterStreak) {
        return streakLength;
      }
      return laterStreak;
    }

    return this.countLongestInBoundsStreak(results, index + 1);
  }

  calculateFitScore() {
    let score = 70;
    let swingFactor = this.paddle.getSwingWeightFactor();
    let consistencyFit = Math.round(this.player.consistency * 15);

    if (this.player.playStyle === "Power Banger") {
      if (swingFactor >= 1.05) {
        score += 9;
      } else if (swingFactor < 0.95) {
        score -= 5;
      }
      if (this.paddle.coreThickness === "13mm" || this.paddle.coreThickness === "14mm") {
        score += 8;
      }
    } else if (this.player.playStyle === "Soft Dinker") {
      if (this.paddle.coreThickness === "16mm") {
        score += 10;
      } else {
        score -= 5;
      }
      if (this.paddle.faceSurface === "Raw Carbon Fiber") {
        score += 5;
      }
    } else {
      if (this.paddle.coreThickness === "16mm") {
        score += 6;
      }
      if (this.paddle.faceSurface === "Raw Carbon Fiber") {
        score += 4;
      }
    }

    score += consistencyFit;
    if (this.paddle.coreMaterial === "Thermoformed" && this.player.playStyle === "Power Banger") {
      score += 3;
    }
    if (score > 100) {
      score = 100;
    } else if (score < 0) {
      score = 0;
    }
    return score;
  }
}

class RallyLabApp {
  constructor() {
    this.controls = {
      playStyle: document.getElementById("playStyle"),
      swingSpeed: document.getElementById("swingSpeed"),
      consistency: document.getElementById("consistency"),
      paddleShape: document.getElementById("paddleShape"),
      coreMaterial: document.getElementById("coreMaterial"),
      coreThickness: document.getElementById("coreThickness"),
      faceSurface: document.getElementById("faceSurface"),
      shotType: document.getElementById("shotType")
    };
    this.paddleCanvas = document.getElementById("paddleCanvas");
    this.courtCanvas = document.getElementById("courtCanvas");
    this.results = [];
    this.bindEvents();
    this.updateRangeLabels();
    this.updateSimulation();
  }

  bindEvents() {
    let app = this;
    let controlNames = Object.keys(this.controls);
    let index;

    for (index = 0; index < controlNames.length; index++) {
      let control = this.controls[controlNames[index]];
      control.addEventListener("change", function () {
        app.updateRangeLabels();
        app.updateSimulation();
      });
      if (control.type === "range") {
        control.addEventListener("input", function () {
          app.updateRangeLabels();
          app.updateSimulation();
        });
      }
    }

    document.getElementById("runSimulation").addEventListener("click", function () {
      app.updateSimulation();
    });

    window.addEventListener("resize", function () {
      app.drawCanvases();
    });
  }

  updateRangeLabels() {
    document.getElementById("swingSpeedValue").textContent = this.controls.swingSpeed.value + " MPH";
    document.getElementById("consistencyValue").textContent = Number(this.controls.consistency.value).toFixed(2);
    this.updateRangeTrack(this.controls.swingSpeed);
    this.updateRangeTrack(this.controls.consistency);
  }

  updateRangeTrack(input) {
    let minValue = Number(input.min);
    let maxValue = Number(input.max);
    let value = Number(input.value);
    let percent = ((value - minValue) / (maxValue - minValue)) * 100;
    input.style.background = "linear-gradient(90deg, var(--lime) 0%, var(--lime) " + percent + "%, #3b4840 " + percent + "%, #3b4840 100%)";
  }

  createPaddle() {
    let options = {
      coreMaterial: this.controls.coreMaterial.value,
      coreThickness: this.controls.coreThickness.value,
      faceSurface: this.controls.faceSurface.value
    };

    if (this.controls.paddleShape.value === "Elongated") {
      return new ElongatedPaddle(options);
    } else if (this.controls.paddleShape.value === "Wide-Body") {
      return new WideBodyPaddle(options);
    }
    return new HybridPaddle(options);
  }

  updateSimulation() {
    let paddle = this.createPaddle();
    let player = new PlayerProfile(
      this.controls.playStyle.value,
      Number(this.controls.swingSpeed.value),
      Number(this.controls.consistency.value)
    );
    let engine = new SimulationEngine(player, paddle, this.controls.shotType.value);
    this.results = engine.runSimulation();
    let fitScore = engine.calculateFitScore();

    this.updateDashboard(player, paddle, engine, fitScore);
    this.drawCanvases(paddle);
  }

  updateDashboard(player, paddle, engine, fitScore) {
    let totals = { IN_BOUNDS: 0, NET_FAULT: 0, OUT_LONG: 0, POP_UP: 0 };
    let speedTotal = 0;
    let spinTotal = 0;
    let index;

    for (index = 0; index < this.results.length; index++) {
      let result = this.results[index];
      totals[result.outcome]++;
      speedTotal += result.exitVelocity;
      spinTotal += Math.abs(result.spin);
    }

    document.getElementById("avgSpeed").textContent = (speedTotal / this.results.length).toFixed(1);
    document.getElementById("avgSpin").textContent = Math.round(spinTotal / this.results.length).toLocaleString("en-US");
    document.getElementById("inBounds").textContent = totals.IN_BOUNDS + "%";
    document.getElementById("netFault").textContent = totals.NET_FAULT + "%";
    document.getElementById("outLong").textContent = totals.OUT_LONG + "%";
    document.getElementById("popUp").textContent = totals.POP_UP + "%";
    document.getElementById("longestStreak").textContent = engine.countLongestInBoundsStreak(this.results, 0);
    document.getElementById("fitScore").textContent = fitScore;
    document.getElementById("fitPill").textContent = fitScore + " / 100";
    document.getElementById("hardwareAdvice").textContent = player.getHardwareAdvice(paddle, fitScore);
    document.getElementById("paddleDimensions").textContent = paddle.lengthInches.toFixed(2) + " × " + paddle.widthInches.toFixed(2) + " IN";
    let sweetSpot = paddle.getSweetSpot();
    document.getElementById("paddleSweetSpot").textContent = "SWEET SPOT · R" + (sweetSpot.row + 1) + " / C" + (Math.round(sweetSpot.column) + 1);
  }

  prepareCanvas(canvas) {
    let rectangle = canvas.getBoundingClientRect();
    let pixelRatio = window.devicePixelRatio || 1;
    let width = Math.max(1, Math.floor(rectangle.width * pixelRatio));
    let height = Math.max(1, Math.floor(rectangle.height * pixelRatio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    let context = canvas.getContext("2d");
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    return { context: context, width: rectangle.width, height: rectangle.height };
  }

  drawCanvases(paddle) {
    if (!paddle) {
      try {
        paddle = this.createPaddle();
      } catch (error) {
        return;
      }
    }
    this.drawPaddle(paddle);
    this.drawCourt();
  }

  drawPaddle(paddle) {
    let canvasInfo = this.prepareCanvas(this.paddleCanvas);
    let context = canvasInfo.context;
    let width = canvasInfo.width;
    let height = canvasInfo.height;
    let bodyHeight = Math.min(height * 0.78, 213);
    let bodyWidth = Math.min(bodyHeight * paddle.widthInches / paddle.lengthInches, width * 0.7);
    let centerX = width / 2;
    let centerY = height / 2 - 3;
    let bodyLeft = centerX - bodyWidth / 2;
    let bodyTop = centerY - bodyHeight / 2;
    let gridPadding = 7;
    let cellWidth = (bodyWidth - gridPadding * 2) / 8;
    let cellHeight = (bodyHeight - gridPadding * 2) / 16;
    let row;
    let column;
    let maximumRestitution = paddle.restitution;
    let sweetSpot = paddle.getSweetSpot();

    context.clearRect(0, 0, width, height);
    context.save();
    context.shadowColor = "rgba(0, 0, 0, .35)";
    context.shadowBlur = 18;
    context.fillStyle = "#29332e";
    context.beginPath();
    context.roundRect(bodyLeft, bodyTop, bodyWidth, bodyHeight, Math.min(bodyWidth / 2, 19));
    context.fill();
    context.restore();

    for (row = 0; row < 16; row++) {
      for (column = 0; column < 8; column++) {
        let cell = paddle.faceGrid[row][column];
        let ratio = cell.restitution / maximumRestitution;
        let heatRatio = (ratio - 0.48) / 0.52;
        if (heatRatio < 0) {
          heatRatio = 0;
        } else if (heatRatio > 1) {
          heatRatio = 1;
        }
        let hue = 210 - heatRatio * 198;
        let lightness = 35 + heatRatio * 14;
        context.fillStyle = "hsl(" + hue + ", 60%, " + lightness + "%)";
        context.fillRect(bodyLeft + gridPadding + column * cellWidth + 0.5, bodyTop + gridPadding + row * cellHeight + 0.5, cellWidth - 1, cellHeight - 1);
      }
    }

    context.strokeStyle = "rgba(237, 242, 232, .5)";
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(bodyLeft, bodyTop, bodyWidth, bodyHeight, Math.min(bodyWidth / 2, 19));
    context.stroke();

    context.fillStyle = "#35423b";
    context.beginPath();
    context.roundRect(centerX - bodyWidth * 0.12, bodyTop + bodyHeight - 4, bodyWidth * 0.24, 54, 7);
    context.fill();
    context.strokeStyle = "rgba(211, 246, 109, .25)";
    context.stroke();

    for (let shotIndex = 0; shotIndex < this.results.length; shotIndex++) {
      let shot = this.results[shotIndex];
      let dotX = bodyLeft + gridPadding + (shot.impactColumn + 0.5) * cellWidth;
      let dotY = bodyTop + gridPadding + (shot.impactRow + 0.5) * cellHeight;
      context.fillStyle = "rgba(255, 255, 245, .33)";
      context.beginPath();
      context.arc(dotX, dotY, 1.7, 0, Math.PI * 2);
      context.fill();
    }

    context.strokeStyle = "rgba(247, 255, 226, .72)";
    context.setLineDash([3, 3]);
    context.beginPath();
    context.arc(
      bodyLeft + gridPadding + (sweetSpot.column + 0.5) * cellWidth,
      bodyTop + gridPadding + (sweetSpot.row + 0.5) * cellHeight,
      Math.min(cellWidth, cellHeight) * 2.05,
      0,
      Math.PI * 2
    );
    context.stroke();
    context.setLineDash([]);
  }

  drawCourt() {
    let canvasInfo = this.prepareCanvas(this.courtCanvas);
    let context = canvasInfo.context;
    let width = canvasInfo.width;
    let height = canvasInfo.height;
    let marginLeft = 32;
    let marginRight = 14;
    let marginTop = 28;
    let marginBottom = 33;
    let courtWidth = width - marginLeft - marginRight;
    let courtHeight = height - marginTop - marginBottom;
    let scaleX = courtWidth / 44;
    let scaleY = courtHeight / 12;
    let netX = marginLeft + 22 * scaleX;
    let courtBottom = marginTop + courtHeight;
    let colors = {
      IN_BOUNDS: "155, 229, 138",
      NET_FAULT: "242, 123, 114",
      OUT_LONG: "243, 167, 97",
      POP_UP: "191, 145, 255"
    };

    context.clearRect(0, 0, width, height);
    context.fillStyle = "#19231f";
    context.fillRect(marginLeft, marginTop, courtWidth, courtHeight);
    context.fillStyle = "rgba(211, 246, 109, .035)";
    context.fillRect(marginLeft, marginTop + courtHeight * 0.35, courtWidth, courtHeight * 0.3);

    context.lineWidth = 1;
    for (let shotIndex = 0; shotIndex < this.results.length; shotIndex++) {
      let shot = this.results[shotIndex];
      let trajectory = shot.trajectory;
      context.strokeStyle = "rgba(" + colors[shot.outcome] + ", .17)";
      context.lineWidth = 1;
      context.beginPath();
      for (let pointIndex = 0; pointIndex < trajectory.length; pointIndex++) {
        let point = trajectory[pointIndex];
        let plotX = marginLeft + point.x * scaleX;
        let plotY = courtBottom - point.y * scaleY;
        if (pointIndex === 0) {
          context.moveTo(plotX, plotY);
        } else {
          context.lineTo(plotX, plotY);
        }
      }
      context.stroke();
    }

    context.strokeStyle = "rgba(204, 218, 204, .55)";
    context.lineWidth = 1;
    context.setLineDash([]);
    context.beginPath();
    context.moveTo(marginLeft, courtBottom);
    context.lineTo(marginLeft + courtWidth, courtBottom);
    context.moveTo(marginLeft, marginTop);
    context.lineTo(marginLeft, courtBottom);
    context.moveTo(marginLeft + courtWidth, marginTop);
    context.lineTo(marginLeft + courtWidth, courtBottom);
    context.moveTo(marginLeft, marginTop);
    context.lineTo(marginLeft + courtWidth, marginTop);
    context.stroke();

    let kitchenLeft = marginLeft + 15 * scaleX;
    let kitchenRight = marginLeft + 29 * scaleX;
    context.strokeStyle = "rgba(211, 246, 109, .44)";
    context.setLineDash([4, 4]);
    context.beginPath();
    context.moveTo(kitchenLeft, marginTop);
    context.lineTo(kitchenLeft, courtBottom);
    context.moveTo(kitchenRight, marginTop);
    context.lineTo(kitchenRight, courtBottom);
    context.stroke();
    context.setLineDash([]);

    context.strokeStyle = "#f4f3d9";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(netX, courtBottom);
    context.lineTo(netX, courtBottom - 2.833 * scaleY);
    context.stroke();
    context.fillStyle = "#d3f66d";
    context.beginPath();
    context.arc(netX, courtBottom - 2.833 * scaleY, 2.2, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#829087";
    context.font = "8px monospace";
    context.textAlign = "center";
    context.fillText("0 FT", marginLeft, height - 12);
    context.fillText("15", kitchenLeft, height - 12);
    context.fillText("22 FT", netX, height - 12);
    context.fillText("29", kitchenRight, height - 12);
    context.fillText("44 FT", marginLeft + courtWidth, height - 12);
    context.textAlign = "right";
    context.fillText("12 FT", marginLeft - 7, marginTop + 3);
    context.fillText("0", marginLeft - 7, courtBottom + 2);
    context.save();
    context.translate(netX + 8, courtBottom - 2.833 * scaleY - 5);
    context.rotate(-Math.PI / 2);
    context.textAlign = "left";
    context.fillStyle = "#d3f66d";
    context.fillText("34 IN NET", 0, 0);
    context.restore();
  }
}

document.addEventListener("DOMContentLoaded", function () {
  new RallyLabApp();
});
